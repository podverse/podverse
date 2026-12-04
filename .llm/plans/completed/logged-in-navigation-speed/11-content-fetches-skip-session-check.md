**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# 11 — Content fetches stop waiting on the session check

## Issue

[#534](https://github.com/podverse/podverse/issues/534). Search open issues again before the first
product edit (**plan-github-issue**); #534 covers this plan.

## Rows

R24, R14, R13, R16, R18, R23

## Runs after

10

## Files

apps/web/src/lib/seo/fetchers.ts
apps/web/src/utils/redirect/permanentRedirectIfMerged.ts
apps/web/src/app/person/[person_id]/page.tsx
apps/web/src/app/takedown-notice/[podcast_index_id]/page.tsx
apps/web/src/lib/embed/fetchEmbedListData.ts
apps/web/src/lib/embed/resolveEmbedDemoShowcase.ts
release-notes/scratchpad.md

## Why

Every caller below calls `getSSRAuthService()` only to get `ssrApiRequestService`. None reads
`isValidAuthSession` or `termsAcceptanceRequired`. Each call costs a signed-in visitor a session
check (one `/auth/me` after plan 10; two calls before it). `fetchers.ts` is the worst case: its
`getSsrApiRequestService` sits in front of every `get*ForSeoPage` fetcher, so every detail page
(podcast, album, artist, episode, track, clip, chapter, official clip, livestream, playlist,
profile, Podcast Index feed) waits for the session before it can load its own entity.

The API routes these callers hit (channel, item, item soundbite, live item, podroll, remote item,
publisher feed, person, feed, identity resolve, chapters, embed showcase) use no auth middleware,
and routes that do read the token (clip, playlist, account) check it themselves.
`getSSRApiRequestServiceFromCookie()` (added by plan 10 in `apps/web/src/utils/auth/ssrAuth.ts`)
still sends the token, so every response stays exactly what it is today, without the wait.

## The change

Replace each `getSSRAuthService()` call with `getSSRApiRequestServiceFromCookie()` from
`utils/auth/ssrAuth`. Exact edits:

1. `apps/web/src/lib/seo/fetchers.ts` — inside `getSsrApiRequestService` (keep it `cache()`-wrapped
   and keep its name), replace

   ```typescript
   const { ssrApiRequestService } = await getSSRAuthService();
   return ssrApiRequestService;
   ```

   with `return getSSRApiRequestServiceFromCookie();`. Update the import. No fetcher changes.
1. `apps/web/src/utils/redirect/permanentRedirectIfMerged.ts` — replace
   `const { ssrApiRequestService } = await getSSRAuthService();` with
   `const ssrApiRequestService = await getSSRApiRequestServiceFromCookie();`. The early return on
   `MERGE_REDIRECT_CHECKED_HEADER` stays first.
1. `apps/web/src/app/person/[person_id]/page.tsx` — same replacement.
1. `apps/web/src/app/takedown-notice/[podcast_index_id]/page.tsx` — same replacement.
1. `apps/web/src/lib/embed/fetchEmbedListData.ts` — the three sites (search
   `await getSSRAuthService()`), same replacement each time.
1. `apps/web/src/lib/embed/resolveEmbedDemoShowcase.ts` — replace
   `const { ssrApiRequestService: api } = await getSSRAuthService();` with
   `const api = await getSSRApiRequestServiceFromCookie();`.

After the edits, `rg "getSSRAuthService" apps/web/src` lists only `ssrAuth.ts`, `mediaListSsr.ts`,
queues, history, playlists, profiles, notifications, and the three pages plan 12 edits (podcast,
album, artist) if plan 12 has not run yet. Do not touch those.

Use separate `import type` lines per **type-imports-separate-line** if any type import changes.
Do not add comments that narrate the swap (**comments-future-forward**).

## What must not change (R16, R23)

- Every response body: the token is still sent on every request.
- Not-found and error handling in `fetchers.ts` (`loadOrNotFound`) and the embed loaders.
- The merge redirect: same lookups, same order, same redirects.
- No `loading.tsx` and no skeletons (R20).

## Tests

- No new tests: the change swaps which helper builds the same request service, and plan 10's
  `ssrAuth.test.ts` covers that helper.
- Existing E2E that covers these paths (no edits): `channel-merge-redirect.spec.ts`,
  `medium-canonical-route-redirect.spec.ts`, `detail-route-not-found.spec.ts`,
  `playlist-and-edit-route-not-found.spec.ts`, `person-detail.spec.ts`, `embed-routes.spec.ts`,
  `embed-demo-index.spec.ts`, `seo-profile-sharable-status.spec.ts`.

## Release scratchpad

```markdown
## Web detail pages load their content without waiting on the session

- Surfaces: web
- Change: detail pages (episode, track, clip, chapter, official clip, livestream, playlist, profile,
  Podcast Index feed, person, takedown notice), embeds, and the merged-id redirect fetch their
  content straight away. They still send the visitor's token, so private playlists and clips
  answer the same, but they no longer wait for a sign-in check first.
- Who notices: signed-in listeners opening detail pages; they load as fast as signed out.
- Operator steps: none
```
