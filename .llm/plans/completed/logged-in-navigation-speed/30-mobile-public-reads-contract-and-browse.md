**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 30 — Mobile: public reads skip the token refresh (contract and Browse)

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R31, R5, R13, R16, R23

## Runs after

none

## Why

Every mobile read goes through `requestWithMobileAuthRefresh`
(`apps/mobile/src/auth/authRequestWithRefresh.ts`). That wrapper calls `ensureFreshAccessToken`
first. When the access token is missing, unreadable, or within 60 seconds of expiry (it lives
900 seconds), the read waits for a full `/auth/mobile/refresh` round trip before it is sent. A
signed-out user has no refresh token and never waits. That is the logged-in versus logged-out gap
on mobile: after the app has been open or backgrounded for more than about 15 minutes, the first
reads on every screen wait one extra round trip.

Many of those reads return the same body for every viewer. They do not need a bearer, so they do
not need to wait. `requestWithoutMobileAuth` already exists for that shape (no bearer, refuses
under Offline Mode, feeds the connectivity machine, never refreshes and never clears a session).

The API decides which reads vary by viewer. Checked in the controllers:

| Endpoint (mobile call) | Varies by viewer? | Why |
| --- | --- | --- |
| Channel lists `reqChannelGetMany` (podcasts, albums, artists) | **yes** | `ChannelController` `browseExcludeIds` hides the signed-in viewer's Taste Profile excluded channels |
| Item lists `reqItemGetMany` (episodes, tracks) | **yes** | `ItemController` `browseExcludeChannelIds` |
| People `reqPersonList` | **yes** | `PersonController` reads the account |
| Channel episode list / season list (`episodeListChannel`) | **yes** | an archived feed answers 410 with the viewer's Add by RSS follow link |
| Public playlists `reqPlaylistGetMany` with `type: 'public'`, `reqPlaylistTagSearch` | no | no session read |
| Accounts `reqAccountGetMany` (users) | no | no session read |
| Public clips `reqClipGetManyPublic` | no | no session read |
| Upcoming live items `reqLiveItemGetManyUpcoming` | no | no session read |
| Categories `reqCategoryGetAll` | no | no session read |

A stale bearer on a viewer-varying read is worse than waiting: the API treats an expired token as
anonymous (`getActiveSessionAccountId`), so excluded channels would reappear. Those reads keep the
refresh gate (R23). No public route has an account-keyed rate limit (`rateLimitEndpoint` is only on
`auth` and `account` routes), so dropping the bearer does not move anyone into a different bucket.

## Changes

### 1. The contract — `apps/mobile/src/auth/authRequestWithRefresh.ts`

Rewrite the doc comment on `requestWithoutMobileAuth` (no code change). It currently says the
helper is for work outside a signed-in screen. Replace it with:

```ts
/**
 * A read whose response is the same for every viewer, sent with no bearer. It never waits on an
 * access-token refresh, and a token change never has to repeat it. Offline Mode still refuses it,
 * and its outcome still feeds the connectivity machine. It never refreshes or clears a session.
 *
 * A read that looks at the session keeps `requestWithMobileAuthRefresh`: writes, private lists,
 * directory lists that hide the viewer's excluded channels, and channel episode lists (an archived
 * feed answers with the viewer's follow link).
 */
```

### 2. Export — `apps/mobile/src/auth/index.ts`

Change line 3 to:

```ts
export { requestWithMobileAuthRefresh, requestWithoutMobileAuth } from './authRequestWithRefresh';
```

### 3. Browse directory — `apps/mobile/src/screens/browse/browseFeedData.ts`

- Import `requestWithoutMobileAuth` beside `requestWithMobileAuthRefresh` from `'../../auth'`.
- In `fetchBrowseFeedRows`, change these branches to
  `requestWithoutMobileAuth(async (api) => …)` with the same request body:
  `mediaType === 'playlists'`, `'users'`, `'clips'`, `'livestreams'`.
- Leave these on `requestWithMobileAuthRefresh(authDeps, …)`: `'people'`,
  `'episodes' || 'tracks'`, and the final channel branch (podcasts, albums, artists).
- Keep the early `createMobileApiRequestService(authDeps.accessToken)` null check (it is the "API
  base URL is not configured" guard) and keep the `authDeps` parameter.
- Add one paragraph to the doc comment above `fetchBrowseFeedRows`:
  "Podcasts, albums, artists, episodes, tracks, and people hide what the signed-in viewer excluded,
  so they wait for a fresh access token. Playlists, users, clips, and livestreams are the same for
  every viewer and go out with no bearer."
- `searchBrowsePlaylistTags`: remove the `authDeps` parameter, call
  `requestWithoutMobileAuth(async (api) => api.reqPlaylistTagSearch(query))`. New signature:
  `searchBrowsePlaylistTags(query: string): Promise<string[]>`.

### 4. Categories — `apps/mobile/src/screens/browse/browseCategories.ts`

`fetchBrowseCategories` takes no parameter and calls
`requestWithoutMobileAuth(async (api) => api.reqCategoryGetAll())`. Remove the
`MobileAuthRequestContext` type import and the `requestWithMobileAuthRefresh` import if unused.

### 5. Callers — `apps/mobile/src/screens/browse/BrowseScreen.tsx`

- `searchPlaylistTags` (about line 538): body becomes `searchBrowsePlaylistTags(query)`; the
  `useCallback` dependency list becomes `[]`.
- `loadCategories` (about line 571): call `fetchBrowseCategories()`; remove `accessToken`,
  `clearSession`, `refreshToken`, `setTokens` from its dependency list (keep
  `isCategoryRefreshing`, `offlineModeEnabled`). Today the effect at about line 824 lists
  `loadCategories`, so every token refresh reloads the category list; after this change it does not.
- Leave `loadFeed` and its `authDeps` argument as they are (it is already read through
  `loadFeedRef` and does not reload on a token change).
- Remove any `useAuth` fields that become unused in this file; keep the ones `loadFeed` still uses.

### 6. Guidance — `.cursor/rules/mobile-auth-refresh-terminates.mdc`

This is a repo-only rule file (not an `llm-guidance` symlink). In `## Do`, replace the first bullet
with:

```markdown
- Route authenticated product requests through `requestWithMobileAuthRefresh`. A read whose
  response is the same for every viewer goes through `requestWithoutMobileAuth` instead, so it
  never waits on a refresh. A read the API answers differently for a signed-in viewer (excluded
  channels hidden, an archived feed's follow link, private content) keeps the gate: an expired
  bearer reads as anonymous.
- A loader for viewer-independent content does not list `accessToken` (or a memo built from it)
  as a dependency. When it must use the gate, read the auth deps through a ref, so a refresh
  does not reload the screen.
```

## Must stay true

- Signed-out behavior is unchanged (no refresh token means no wait today and no bearer after).
- Offline Mode still refuses every changed read with `OfflineModeEnabledError`; BrowseScreen's
  existing offline handling sees the same error.
- Viewer-varying lists still exclude the viewer's Taste Profile channels.
- No session is cleared or refreshed by a changed call.

## Files

apps/mobile/src/auth/authRequestWithRefresh.ts
apps/mobile/src/auth/index.ts
apps/mobile/src/screens/browse/browseFeedData.ts
apps/mobile/src/screens/browse/browseCategories.ts
apps/mobile/src/screens/browse/BrowseScreen.tsx
apps/mobile/src/screens/browse/browseFeedData.test.ts
.cursor/rules/mobile-auth-refresh-terminates.mdc

## Tests

Update `apps/mobile/src/screens/browse/browseFeedData.test.ts`:

- In the `vi.mock('../../auth', …)` factory, add
  `requestWithoutMobileAuth: (run) => run(directoryApi)` and wrap both wrappers in `vi.fn` held in
  a `vi.hoisted` block (`gatedRequest`, `publicRequest`) so a case can assert which one ran.
- Change `searchBrowsePlaylistTags(authDeps, 'news')` to `searchBrowsePlaylistTags('news')`.
- Add one `it.each` over media types: `podcasts`, `albums`, `artists`, `episodes`, `tracks`,
  `people` call the gated wrapper once and the public one zero times; `playlists`, `users`,
  `clips`, `livestreams` call the public wrapper once and the gated one zero times. Title:
  `'$mediaType waits for a fresh token only when the list varies by viewer'`.
- Add one case: `searchBrowsePlaylistTags` uses the public wrapper.

No Maestro change: Browse flows assert rows, not which wrapper sent them.

## Release scratchpad

```markdown
## Mobile Browse no longer waits on a token refresh for public lists

- Surfaces: mobile
- Change: Browse playlists, users, clips, livestreams, playlist tag search, and the category list
  are sent without a bearer, so they never wait for an access-token refresh. Podcasts, albums,
  artists, episodes, tracks, and people still wait, because the server hides the viewer's excluded
  channels in them. The category list no longer reloads when the access token refreshes.
- Who notices: signed-in listeners who open Browse after the app sat open or in the background for
  more than about 15 minutes
- Operator steps: none
```
