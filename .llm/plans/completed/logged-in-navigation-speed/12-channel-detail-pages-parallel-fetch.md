**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 12 — Podcast, album, and artist pages: no session wait, content in parallel

## Issue

[#534](https://github.com/podverse/podverse/issues/534). Search open issues again before the first
product edit (**plan-github-issue**); #534 covers this plan.

## Rows

R24, R26, R4, R7, R20, R13, R16, R18, R23

## Runs after

10

## Files

apps/web/src/app/podcast/[channel_id]/page.tsx
apps/web/src/app/album/[channel_id]/page.tsx
apps/web/src/app/artist/[channel_id]/page.tsx
apps/web/e2e/podcast-signed-in-navigation.spec.ts
makefiles/local/e2e-spec-order-web.txt
release-notes/scratchpad.md

## Why

The podcast page is the page the operator measured (logged in 1.3–1.8 s, logged out 0.15–0.3 s).
Its server render today:

1. `getSSRAuthService()` — session calls whose result the page never reads (it uses only
   `ssrApiRequestService`).
1. `getChannelForSeoPage()` — a second session check inside `fetchers.ts` (plan 11 removes it).
1. Then five content calls one at a time: soundbites, live items, the episode list, podroll, remote
   items.

The album page has the same shape (live items, tracks by season, podroll, remote items). The artist
page awaits podroll, then the item list. None of these content calls depends on another; each needs
only the channel (its `id_text`, and the channel fields that say whether a podroll or remote items
exist). The channel itself must load first: its `id_text` keys the stored sort preference that
picks the list's sort, and it decides the non-public redirect and the canonical-route redirect.

## The change

### All three pages

Replace `const { ssrApiRequestService } = await getSSRAuthService();` with
`const ssrApiRequestService = await getSSRApiRequestServiceFromCookie();` (from
`utils/auth/ssrAuth`, added by plan 10). Update the import; drop `getSSRAuthService` from it.

### `podcast/[channel_id]/page.tsx` (`PodcastPage`)

Keep, in order: `permanentRedirectIfMerged`, the request service, `getChannelForSeoPage`, the
non-public redirect, `enforceCanonicalChannelRoute`, the stored sort preference, and
`parseSearchParams`. Then start every content call at once:

```typescript
const hasPodroll = (ssrChannel.channel_podroll?.channel_podroll_remote_items?.length ?? 0) > 0;
const hasRemoteItems = (ssrChannel.channel_remote_items?.length ?? 0) > 0;

const [responseItemSoundbites, ssrItemsWithLiveItem, itemList, ssrPodroll, ssrRemoteItems] =
  await Promise.all([
    ssrApiRequestService.reqItemSoundbiteGetManyByChannelIdText(ssrChannel.id_text, {
      page: currentPage,
      sort: currentSort !== 'top' ? currentSort : 'recent',
    }),
    ssrApiRequestService.reqLiveItemGetManyByChannel(ssrChannel.id_text),
    loadChannelItemList(() =>
      ssrApiRequestService.reqItemGetManyByChannel({
        idOrIdText: ssrChannel.id_text,
        page: currentPage,
        sort: currentSort,
        range: currentRange,
      })
    ),
    hasPodroll ? ssrApiRequestService.reqPodrollGetForChannel(ssrChannel.id_text) : null,
    hasRemoteItems ? ssrApiRequestService.reqRemoteItemGetForChannel(ssrChannel.id_text) : null,
  ]);
```

Then keep the existing branch on `itemList.kind` / `currentType` unchanged (archived, clips,
boosts, soundbites, missing → `notFound()`, else episodes), computing `ssrItems`, `ssrClips`,
`ssrTotalPages`, and `directoryRemoved` exactly as today. Remove the `let ssrPodroll = null` and
`let ssrRemoteItems` blocks. Keep `ssrRemoteItems` typed `RemoteItemsResponse | null` (annotate the
destructured name or the tuple element if inference widens it). The JSX props stay the same.

### `album/[channel_id]/page.tsx` (`AlbumPage`)

Same pattern after `parseSearchParams`: one `Promise.all` over
`reqLiveItemGetManyByChannel`, `loadChannelItemList(() => reqItemGetManyByChannelBySeason({…}))`,
podroll (when present), remote items (when present). Keep the `itemList.kind === 'missing'` →
`notFound()` check right after the `Promise.all`, then the `ssrItems` / `ssrTotalPages` /
`directoryRemoved` computation as today.

### `artist/[channel_id]/page.tsx` (`ArtistPage`)

After `getPublisherRemoteItemsForChannelSeoPage` and `enforceCanonicalChannelRoute`, run podroll
(when present) and `loadChannelItemList(() => reqItemGetManyByChannel({…}))` in one `Promise.all`.

### Error behavior

`Promise.all` rejects on the first failed call, so a failing content call still fails the render
(error page), as today. `loadChannelItemList` keeps mapping 404 and 410 to `missing` and
`archived`. Do not wrap these calls in `loadOrNotFound` or a catch-all
(**web-detail-route-not-found**).

### Not in this plan

- `generateMetadata` in these files: it already shares `getChannelForSeoPage` /
  `getPublisherRemoteItemsForChannelSeoPage` through `cache()`; leave it.
- No `loading.tsx`, no skeletons, no Suspense boundaries (R20). The route navigation spinner stays.

## What must not change (R16, R23)

- Which calls run: podroll and remote items only when the channel has them; soundbites with the
  same `sort` mapping; the same page, sort, and range on the item list.
- The props passed to `PodcastPageClient`, `AlbumPageClient`, `ArtistPageClient`.
- Subscribe state, seen marks, queue markers, and the notification bell come from client
  components and the root layout; this plan does not touch them.
- Redirects (merged id, non-public feed, canonical medium) and not-found behavior.

## Tests

**New** `apps/web/e2e/podcast-signed-in-navigation.spec.ts`, following
`podcasts-unseen-badges.spec.ts` (login with `page.request.post` to the API login URL, seed user
`e2e-user@example.com`, constants from `./helpers/seedConstants`, screenshots with
`capturePageLoad` / `captureVerifiedElement`) and **e2e-readability**:

- Test: "A signed-in listener who clicks a podcast on the Subscribed list lands on that podcast with
  its episodes and the Unsubscribe control." Steps: log in; `page.goto('/?sort=a_z')`; wait for the
  row link to `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`; click it (client navigation); expect the
  URL path, the `h1` with `E2E_PODCAST_CHANNEL_TITLE`, at least one episode row, and the header
  Unsubscribe button. Read the podcast header component and
  `first-subscribe-push-already-allowed.spec.ts` (`headerButton`) for the exact accessible name
  before asserting.
- Test: "A signed-out visitor who opens the same podcast sees its episodes and the Subscribe
  control." Steps: `page.goto('/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}')`; expect the title, an
  episode row, and the Subscribe button.

Add `apps/web/e2e/podcast-signed-in-navigation.spec.ts` to
`makefiles/local/e2e-spec-order-web.txt` on the line after
`apps/web/e2e/podcast-podroll-stubs.spec.ts` (**e2e-report-order**).

Existing E2E that covers these pages (no edits): `podcast-podroll-stubs.spec.ts`,
`channel-remote-item-list.spec.ts`, `artist-page-albums-and-tracks.spec.ts`,
`podcasts-unseen-episode-dots.spec.ts`, `channel-notification-bell-push-prompt.spec.ts`,
`podcast-channel-rss-parse-status.spec.ts`, `detail-section-chips.spec.ts`,
`channel-merge-redirect.spec.ts`, `medium-canonical-route-redirect.spec.ts`.

## Release scratchpad

```markdown
## Podcast, album, and artist pages open as fast signed in as signed out

- Surfaces: web
- Change: the podcast, album, and artist pages no longer wait for a sign-in check before loading,
  and they request their soundbites, live items, episode or track list, podroll, and remote items
  at the same time instead of one after another.
- Who notices: everyone opening a podcast, album, or artist page; signed-in listeners most, whose
  podcast page took well over a second on alpha and should now take about the signed-out time.
- Operator steps: none
```
