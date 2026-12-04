**Cursor model:** Opus 5.5 · **Reasoning:** high

# 10 — One cached `/auth/me` per request, and a no-session-check request service

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — Web and mobile: logged-in navigation into
podcast pages is as fast as logged out. Search open issues again before the first product edit
(**plan-github-issue**); #534 covers this plan.

## Rows

R3, R4, R6, R7, R14, R24, R25, R13, R16, R18, R23

## Runs after

none

## Files

apps/web/src/utils/auth/ssrAuth.ts
apps/web/src/utils/auth/ssrAuth.test.ts
apps/web/src/app/my-profile/page.tsx
apps/web/src/app/my-profile/page.test.ts
apps/web/src/app/profile/[id_text]/page.tsx
apps/web/src/app/profile/[id_text]/page.test.ts
release-notes/scratchpad.md

## Why (answers R3, R6, R7)

What blocks logged-in users is the session check in `apps/web/src/utils/auth/ssrAuth.ts`, not the
content calls. `getSSRAuthService()` makes two sequential API calls for a request that carries the
`jwt` cookie: `GET /auth/check-session`, then `GET /auth/me` (plus the public client config for
the terms version). Nothing caches it, so every caller pays again. A signed-out request has no
cookie and returns at once. That asymmetry is the whole measured gap.

The API runs the same check for both routes: `AccountController.checkIfValidAuthSession` and
`AccountController.getLoggedInAccount` (`apps/api/src/controllers/account/account.ts`) both call
`ensureAuthenticated` with `skipMembershipStatus: true, skipTermsAcceptance: true`. `/auth/me`
succeeding therefore implies `/auth/check-session` would succeed, and a 401 from either means the
session is gone. `/auth/check-session` adds nothing once `/auth/me` is called.

The API's session-ended notice is a read-only status lookup (`checkAccountSession` in
`apps/api/src/lib/auth/accountSessionStore.ts`), so one call instead of two loses no notice.

Pages that only fetch content do not need the session at all; plans 11 and 12 move them to
`getSSRApiRequestServiceFromCookie`. List pages (Browse, Subscribed, Recommendations, Add by RSS,
playlists, profiles, queues, history) do need it before they fetch: the session picks which list
they request (for example `isAuthenticated ? 'subscribed' : 'global'` in `parseSearchParams` of
`apps/web/src/app/_media-lists/podcasts/podcastsListSsr.ts`). They keep awaiting the session, now
one shared `/auth/me` instead of two calls, and on a full page load the same call the layout makes.

## The change

### `ssrAuth.ts`

1. **`getSSRApiRequestServiceFromCookie()`** (new, exported, async). Reads the `jwt` cookie and
   returns `getSSRApiRequestService(jwt)`. Makes no network call. Doc comment, in substance:
   "Sends the viewer's token and makes no session call. The API checks the token itself on routes
   that read it. Use it for content fetches. Use `getSSRAuthState` or `getSSRAuthService` only when
   the page itself branches on the session." This is the helper plans 11 and 12 switch content
   callers to.
1. **`getSSRAuthState`** becomes `cache(async () => …)` from `react`, so the root layout, the page,
   `generateMetadata`, and any helper in the same server render share one `/auth/me` call. The
   Next.js docs bundled with this version (`node_modules/next/dist/docs/01-app/02-guides/
   authentication.md`, `getUser = cache(...)`) use the same pattern, and layouts and pages render
   in parallel, so whichever starts first makes the call and the other awaits it.
1. **`SSRAuthState`** becomes a discriminated union so callers can tell "signed out" from "the
   call failed":

   ```typescript
   export type SSRAuthState =
     | { status: 'signed_in'; account: DTOAccount; sessionEndedNotice: null }
     | { status: 'signed_out'; account: null; sessionEndedNotice: AuthSessionEndedNotice | null }
     | { status: 'unknown'; account: null; sessionEndedNotice: null; error: unknown };
   ```

   - No cookie: `signed_out`, notice `null`, no request.
   - `/auth/me` answers: `signed_in`.
   - `/auth/me` answers 401 (read with `getErrorResponseStatus` from `@podverse/helpers`):
     `signed_out` with `parseAuthSessionEndedError(error)`.
   - Any other failure (5xx, network, timeout): `unknown`, carrying the error.

   `account` and `sessionEndedNotice` keep their names and meanings, so
   `const { account, sessionEndedNotice } = await getSSRAuthState()` in `apps/web/src/app/layout.tsx`
   compiles and behaves the same before and after this plan (plan 13 edits the layout in parallel
   and relies on that). Confirm `reqAuthMe`'s return type; if it can return a falsy value, map that
   to `unknown`.
1. **`getSSRAuthService()`** keeps its return shape (`isValidAuthSession`,
   `termsAcceptanceRequired`, `ssrApiRequestService`) so its unchanged callers (`mediaListSsr.ts`,
   queues, history, playlists, profiles, notifications) need no edit. Rebuild it on the cached
   state and drop `reqAuthCheckSession`:
   - No cookie: return at once, as today (no config call, no request).
   - Cookie: `await Promise.all([getSSRAuthState(), getConfigResolved()])`. The config call is
     already per-request cached; starting it beside `/auth/me` keeps it off the critical path.
   - `signed_in`: `isValidAuthSession: true`,
     `termsAcceptanceRequired: isTermsAcceptanceRequired(account, terms version)`.
   - `signed_out` or `unknown`: both `false`.
   - `ssrApiRequestService` carries the token in every branch, as today.
1. `getSSRLoggedInAccount()` and `getSSRJwtFromCookies()` stay, unchanged in behavior.
1. Write doc comments on the three entry points so the choice is legible in the file (R14): content
   fetch → `getSSRApiRequestServiceFromCookie`; branch on signed-in, terms, or session ended →
   `getSSRAuthService` / `getSSRAuthState`; both cost at most one `/auth/me` per request. Follow
   **comments-future-forward** (no "previously", no plan numbers).

### `my-profile/page.tsx`

Today it calls `getSSRAuthService()` and then `reqAuthMe()` again (three API calls). Read
`getSSRAuthState()` once instead:

- `signed_in` → `<MyProfilePageClient ssrAccount={account} />`.
- `signed_out` → `<MyProfileLoginRequired title={…} />` (today's "session check failed" branch).
- `unknown` → `redirect('/')` (today's "`/auth/me` failed after the check passed" branch).

### `profile/[id_text]/page.tsx`

Today it calls `getSSRAuthService()`, then the account, then `reqAuthMe()` again. Instead:

- `const [authState, ssrAccount] = await Promise.all([getSSRAuthState(), getAccountOrRedirectToProfiles(id_text)])`.
  `getSSRAuthState` never rejects, so a rejection is still the account's redirect or not-found,
  exactly as today. Keep `getAccountOrRedirectToProfiles` and its catch untouched
  (**web-detail-route-not-found** § The one redirect).
- `unknown` → `throw authState.error` (keeps the tested "rethrow instead of redirecting" contract).
- `signed_in` and `authState.account.id === ssrAccount.id` → `redirect(ROUTES.MY_PROFILE)`.
- Otherwise render as today.

## What must not change (R16, R23)

- Signed-in, signed-out, and session-ended rendering of every page that uses these helpers.
- The layout's `sessionEndedNotice` and `ssrShouldLogout` handling (the layout still reads
  `account` and `sessionEndedNotice`).
- The terms gate: `termsAcceptanceRequired` is computed from the same account and the same config
  version.
- `canLoadPrivateSsrData` in `mediaListSsr.ts` keeps its meaning and type. Do not edit
  `mediaListSsr.ts` (area D builds on its shape).
- The API: no route, response, or OpenAPI change. `/auth/check-session` stays for other clients.
- No `loading.tsx` and no skeletons (R20).

The one behavior difference, accepted: when `/auth/me` fails with a non-401 error,
`getSSRAuthService` reports `isValidAuthSession: false`. Before, it reported `true` (with terms
`false`) in the rare case where `/auth/check-session` passed but `/auth/me` failed. The root
layout already treats any `/auth/me` failure as signed out, so the pages now agree with it.

## Tests

- **New** `apps/web/src/utils/auth/ssrAuth.test.ts` (Vitest). Mock `next/headers` (`cookies`),
  `../../factories/apiRequestService` (`getSSRApiRequestService` returns a fake with `reqAuthMe`
  and `reqAuthCheckSession` spies), and `../../config/loadPublicClientConfig.server`. Cases:
  - No cookie: `signed_out`, no request, `getSSRAuthService` reports both flags `false`, config
    not loaded.
  - `/auth/me` answers with current terms: `signed_in`; `getSSRAuthService` valid, terms not
    required; `reqAuthCheckSession` never called.
  - `/auth/me` answers with outdated terms: terms required.
  - `/auth/me` 401 with a session-ended body: `signed_out` with the parsed notice.
  - `/auth/me` 500: `unknown` carrying the error; `getSSRAuthService` reports `false`.
  - `getSSRApiRequestServiceFromCookie` passes the token and makes no request.
  React's `cache` is a passthrough outside a server render (`react` client build), so do not
  assert dedupe in Vitest; the per-request sharing is covered by the server render itself.
- **Update** `apps/web/src/app/profile/[id_text]/page.test.ts`: mock `getSSRAuthState` instead of
  `getSSRAuthService`. Keep the five existing cases (own profile → `/my-profile`; `/auth/me`
  failure → rethrow, now via `status: 'unknown'`). Add: a viewer whose session ended (`signed_out`)
  sees the profile rendered, not redirected.
- **New** `apps/web/src/app/my-profile/page.test.ts`: signed out → login-required element;
  `unknown` → redirect to `/`; signed in → client element with the account. Mock
  `next-intl/server` `getTranslations` and the two components the page renders (`MyProfileLoginRequired`,
  `MyProfilePageClient`).
- Existing E2E that covers the session paths (no edits): `web-session-ended-notice.spec.ts`,
  `web-session-renewal.spec.ts`, `terms-version-acceptance.spec.ts`, `notifications-inbox.spec.ts`,
  `seo-profile-sharable-status.spec.ts`, `profile-content-chips.spec.ts`, `navbar-chrome.spec.ts`
  (my-profile link), `queues-history-layout.spec.ts`, `playlists-profiles-chips.spec.ts`,
  `media-list-chips.spec.ts`.

## Release scratchpad

```markdown
## Web pages check the session once per request

- Surfaces: web
- Change: the server render asks the API for the signed-in account (`/auth/me`) at most once per
  request, shared by the root layout and the page, and no longer calls `/auth/check-session`
  first. My Profile and profile pages reuse that one answer instead of asking again.
- Who notices: signed-in listeners; pages that check the session (Browse, Subscribed, playlists,
  profiles, queues, history, notifications, My Profile) answer sooner. Nothing on screen changes.
- Operator steps: none
```
