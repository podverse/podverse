**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# 50 — Web server pages follow one session check and parallel fetches

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — Web and mobile: logged-in navigation into
podcast pages is as fast as logged out. Search open issues again before the first product edit
(**plan-github-issue**); #534 covers this plan. This plan edits guidance only.

## Rows

R1, R2, R8, R9, R10, R11, R12, R15, R17, R33, R34, R13, R18

## Runs after

10, 11, 12, 13

## Files

.cursor/rules/web-ssr-session-and-parallel-fetch.mdc
.cursor/rules/rule-index.mdc
.cursor/skills/web/SKILL.md
.cursor/skills/web/01-component-patterns.md
.cursor/skills/web/02-api-data-fetching.md
.cursor/skills/web/09-performance-optimization.md

## Report already written

`00-REPORT.md` in this set is the report the request asked for (timing differences, theories,
solutions mapped to plan numbers, localhost). It covers R1, R2, R8, R9, R10, R11, and R12.

Do not edit `00-REPORT.md`. Do not browse alpha. Do not add `00-REPORT.md` to a commit by
rewriting it. The implementation of this plan is the guidance files below.

## Why

`.cursor/skills/web/01-component-patterns.md` (Creating a New Page with SSR),
`02-api-data-fetching.md` (Server Component Pattern), and `09-performance-optimization.md`
(Server Component Data Fetching) tell a new page to `await getSSRAuthService()` in order to
obtain `ssrApiRequestService`. That is the pattern plans 10–13 remove. A search of `.cursor` for
`getSSRAuthService` hits only those three files. They are ordinary files in this repo, not
`llm-guidance` symlinks.

Plans 10–13 leave this pattern in the helpers:

- `getSSRApiRequestServiceFromCookie()` in `apps/web/src/utils/auth/ssrAuth.ts` sends the
  viewer's token and makes no session call. Content fetches use it.
- `getSSRAuthState` is wrapped in React `cache()`. `getSSRAuthService` is built on that cached
  state and does not call `/auth/check-session`. Use either one only when the page branches on
  signed-in, terms, or session ended. Each costs at most one `/auth/me` per request.
- Podcast, album, and artist pages load the channel first, then run the independent content
  calls in one `Promise.all`.
- The root layout starts its independent calls together. It does not render again on client
  navigation, so a new page's own server calls are what navigation speed depends on.
- No `loading.tsx`. The route keeps the navigation spinner (R20).

List pages that choose the request from the session (Browse and Subscribed pick `subscribed`
versus `global`) still await `getSSRAuthService`. That await is one shared `/auth/me`, not a
content-page pattern to copy onto a page that does not branch.

Mobile already has the matching split. Plan 30 writes it into
`.cursor/rules/mobile-auth-refresh-terminates.mdc`. Do not edit that file. The new web rule
points at it in one short section so the two surfaces are not mixed.

`.cursor/rules/web-detail-route-not-found.mdc` stays as it is. Its example calls
`getSsrApiRequestService()`, which plan 11 keeps as the cached fetcher entry. It does not tell
the page to await the session first.

## The change

### New rule `.cursor/rules/web-ssr-session-and-parallel-fetch.mdc`

`alwaysApply: false`. Globs:

- `apps/web/src/app/**/page.tsx`
- `apps/web/src/app/**/layout.tsx`
- `apps/web/src/lib/seo/fetchers.ts`
- `apps/web/src/utils/auth/ssrAuth.ts`

Description: a server page in `apps/web` fetches content without waiting on the session, and
runs independent server calls together.

Write the body below. Do not cite a plan, a step, or `.llm/`. Follow
**comments-future-forward** for any sentence that could be read as history. Single quotes in
TypeScript samples.

```markdown
# Web server fetches: session check and parallel calls

A signed-in server render that waits on the session before it loads content holds the
navigation until that check returns. A signed-out render skips the check. Content the API
answers the same way with or without a token does not wait.

Helpers live in `apps/web/src/utils/auth/ssrAuth.ts`.

## Do

- Fetch content with `getSSRApiRequestServiceFromCookie()`. It sends the viewer's token and
  makes no session call. The API checks the token on routes that read it.
- Call `getSSRAuthState` or `getSSRAuthService` only when this page branches on signed-in,
  terms, or the session-ended notice. Either one costs at most one `/auth/me` per request,
  shared with the layout and with `generateMetadata`.
- A list page that chooses which request to send from the session (subscribed versus global,
  or any private list) awaits `getSSRAuthService` or `getSSRAuthState` before that request.
- Load the entity the page renders first when later calls need its id. Detail entities go
  through a `get*ForSeoPage` fetcher (`web-detail-route-not-found`).
- Start the calls that need only that entity in one `Promise.all`.
- On a full load, start the root layout's independent calls together. The layout does not
  render again on client navigation, so a page's own server calls are what that navigation
  waits on.

## Don't

- Don't `await getSSRAuthService()` just to obtain a request client.
- Don't call `/auth/check-session` from a server page. `/auth/me` is the session read.
- Don't add `loading.tsx`. The route keeps the navigation spinner.
- Don't cache the category list with a revalidate window. Category edits should show on the
  next full load.
- Don't drop a branch on the session-ended notice, the terms gate, subscribe state, seen
  marks, queue markers, the notification bell, or a membership gate to make the page faster.

## Mobile

A read that is the same for every viewer uses `requestWithoutMobileAuth`. A read that depends
on the signed-in user keeps `requestWithMobileAuthRefresh`. A loader for viewer-independent
content does not depend on `accessToken`. The 401 path stays in `mobile-auth-refresh-terminates`.

## Related

- `web-detail-route-not-found` — an API 404 on the page's entity renders Not Found
- `mobile-auth-refresh-terminates` — bearer refresh and the 401 path
```

### `rule-index.mdc`

Add this bullet after the existing `web-detail-route-not-found` bullet. Leave that bullet.

```markdown
- A server page, server layout, or server data fetch in `apps/web` →
  `web-ssr-session-and-parallel-fetch`
```

### `01-component-patterns.md`

Under **Creating a New Page with SSR**:

- Step 3 of Pattern Structure becomes: fetch content with `getSSRApiRequestServiceFromCookie()`.
  Call `getSSRAuthState` or `getSSRAuthService` only when the page branches on the session.
- Replace the server-page sample's import and the `getSSRAuthService()` line. The sample keeps
  one content call (it is the single-fetch page). Use single quotes in that sample. Point the
  import at `../../utils/auth/ssrAuth`, as the sample's page path requires.

```typescript
import { getSSRApiRequestServiceFromCookie } from '../../utils/auth/ssrAuth';
```

```typescript
  const api = await getSSRApiRequestServiceFromCookie();
  const response = await api.reqSomeEndpoint({ page, sort });
```

- Replace the Key Points bullet "Use `getSSRAuthService()` to get authenticated API service"
  with: content uses `getSSRApiRequestServiceFromCookie()`. A page that branches on the session
  uses `getSSRAuthService` or `getSSRAuthState`, which share one `/auth/me` per request. A list
  that chooses its request from the session awaits that helper first.

Leave the client-component, modal, list, and context sections alone.

### `02-api-data-fetching.md`

In **Server Component Pattern**, replace the import and the session line:

```typescript
import { getSSRApiRequestServiceFromCookie } from '../../utils/auth/ssrAuth';

export default async function MyPage() {
  const api = await getSSRApiRequestServiceFromCookie();

  try {
    const response = await api.reqMyNewEndpoint({ param: 'value' });
    const data = response.data;
    return <MyClientComponent ssrData={data} />;
  } catch (error) {
    return <ErrorComponent />;
  }
}
```

Replace the Key Points server bullet with the same split as 01: cookie helper for content,
`getSSRAuthService` / `getSSRAuthState` only when the page branches, one `/auth/me` per request.
Leave the client pattern and the rate-limit sections alone.

### `09-performance-optimization.md`

Anchor: heading `### Server Component Data Fetching` (the sample that awaits
`getSSRAuthService` and then one podcast call).

Replace that "server component fetches" sample with the order plans 11 and 12 use. Keep the
client-fetch sample under it. Use single quotes in the new sample. Imports match a page at
`apps/web/src/app/podcast/[channel_id]/page.tsx`. The sample shows order. The real page still
applies the saved sort, `loadChannelItemList`, and the podroll and remote-item guards.

`apiRequest` returns the response body. Checked return shapes:

- `getChannelForSeoPage` returns the channel.
- `reqLiveItemGetManyByChannel` returns `DTOItem[]` (the podcast page spreads it).
- `reqItemSoundbiteGetManyByChannelIdText` and `reqItemGetManyByChannel` return
  `ApiListResponse`, so the list is `.data`.

```typescript
import { getChannelForSeoPage } from '../../../lib/seo/fetchers';
import { getSSRApiRequestServiceFromCookie } from '../../../utils/auth/ssrAuth';

export default async function PodcastPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [api, channel] = await Promise.all([
    getSSRApiRequestServiceFromCookie(),
    getChannelForSeoPage(id),
  ]);
  const [soundbites, liveItems, episodes] = await Promise.all([
    api.reqItemSoundbiteGetManyByChannelIdText(channel.id_text, { page: 1, sort: 'recent' }),
    api.reqLiveItemGetManyByChannel(channel.id_text),
    api.reqItemGetManyByChannel({
      idOrIdText: channel.id_text,
      page: 1,
      sort: 'recent',
      range: null,
    }),
  ]);

  return (
    <PodcastClient
      channel={channel}
      episodes={episodes.data}
      liveItems={liveItems}
      soundbites={soundbites.data}
    />
  );
}
```

Under **Request Deduplication**, add two sentences after the `fetch` sample: Next dedupes
identical `fetch` calls. The web API client is axios, so two session reads are not deduped that
way. One `/auth/me` per request is `getSSRAuthState`'s React `cache()`.

Do not rewrap the rest of this file.

### `SKILL.md`

Under **Quick Start**, add one bullet:

- **Server session and parallel fetches** — `web-ssr-session-and-parallel-fetch`, and the server
  samples in [02-api-data-fetching.md](02-api-data-fetching.md)

Under the `02-api-data-fetching.md` list, add a line: server content fetch uses
`getSSRApiRequestServiceFromCookie`.

## What must not change

- Product code, tests, and `release-notes/scratchpad.md`.
- `.cursor/rules/mobile-auth-refresh-terminates.mdc` (plan 30 owns the mobile wording).
- `.cursor/rules/web-detail-route-not-found.mdc`.
- `00-REPORT.md`.
- Anything under `llm-guidance/`. These edits are repo-only `.cursor` files.

## Tests

none. Guidance only. No app, API, or E2E change.

## Release scratchpad

none
