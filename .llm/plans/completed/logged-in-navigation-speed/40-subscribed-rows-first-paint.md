**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 40 — Subscribed lists paint the server page first

## Issue

[#534](https://github.com/podverse/podverse/issues/534). Search open issues again before the first
product edit (**plan-github-issue**); #534 covers this plan. [#536](https://github.com/podverse/podverse/issues/536)
is a separate bug. Do not edit `apps/web/src/i18n/request.ts`.

## Rows

R29, R30, R13, R16, R18, R20, R23, R35

## Runs after

none

## Files

apps/web/src/utils/subscribed/subscribedListPaint.ts
apps/web/src/utils/subscribed/subscribedListPaint.test.ts
apps/web/src/app/_media-lists/podcasts/PodcastsPageList.tsx
apps/web/src/app/_media-lists/podcasts/podcastsFilter.test.ts
apps/web/src/app/_media-lists/artists/ArtistsPageList.tsx
apps/web/src/app/_media-lists/albums/AlbumsPageList.tsx
apps/web/src/app/_media-lists/episodes/EpisodesPageList.tsx
apps/web/src/app/_media-lists/tracks/TracksPageList.tsx
apps/web/src/app/_media-lists/livestreams/LivestreamsPageList.tsx
release-notes/scratchpad.md

## Tests

- **New** `apps/web/src/utils/subscribed/subscribedListPaint.test.ts` (Vitest). Cases are listed
  under the helper below. `channelListPaint` still ignores the filter term, so this file gains no
  filter cases. No new Playwright spec.
- **Update** `apps/web/src/app/_media-lists/podcasts/podcastsFilter.test.ts`. Add the two cases
  named in the podcasts-only section. Leave the existing `selectFilteredSubscribedPage` cases.
  `paginates the matches, not the subscriptions` and `clamps a page past the end of the filtered
  results` already lock the paging rule, so do not add another paging case.
- Do not edit `apps/web/e2e/podcast-signed-in-navigation.spec.ts` (plan 12),
  `apps/web/e2e/podcasts-subscribed-filter.spec.ts`, or `apps/web/e2e/media-list-chips.spec.ts`.
  Those specs already require the seeded Subscribed podcast link and, in the chips spec, the
  Add by RSS feed link after the stored read. They keep passing: the seeded `<a href="/podcast/…">`
  is in the first paint, and the feed link appears once the stored read returns.
- `apps/web/e2e/podcasts-subscribed-filter.spec.ts` still passes unchanged. The first test waits
  for the livestream row, a podcast-row count of 0, and `Showing 1`, then for
  `No subscriptions match your filter.` and `Showing 0`. The second test waits for
  `Second Page Only Show` (the route mock returns that title only for page 2 of
  `/channel/subscribed/az`) and `Showing 1`. Those `expect` calls retry. Before
  `useFullSubscribedChannels` is ready the count and the no-matches message are blank, and a
  page-2 title is absent. The walk still starts when the term is non-empty (`isLocalPaging`),
  and the settled list is today's complete filtered result. The spec does not assert the blank
  count, and it does not assert that a match outside the first page is visible before the walk.

## Release scratchpad

```markdown
## Subscribed lists paint server rows immediately

- Surfaces: web
- Change: Subscribed Podcasts, Artists, and Albums include the server page in the first HTML.
  Stored Add by RSS feeds mix in when the browser read returns. The full subscription walk and
  the Add by RSS refresh finish in the background and the list re-sorts, with no spinner over
  rows already painted. The spinner stays only while an empty server page is still waiting on
  that read, so a library of only Add by RSS feeds does not flash empty. Episodes, Tracks, and
  Livestreams also keep their server rows on screen during that read. On Podcasts, a non-empty
  filter term narrows those painted rows immediately. The results count and the no-matches
  message stay blank, and the term does not add a spinner. When the full subscribed list is
  ready, Podcasts switches to the complete filtered result and shows the same count as before.
- Who notices: signed-in people opening Subscribed, especially when they also follow Add by RSS
  feeds or type in the Podcasts filter
- Operator steps: none
```

## Why (R30)

`subscribedPage.tsx` already server-fetches the signed-in page. `loadPodcastsListProps` (and the
artist and album loaders) call the list API when `canLoadPrivateSsrData` is true and pass the
page in as `ssrChannels`. Browse uses the same loaders with scope `'browse'`.

`PodcastsPageList`, `ArtistsPageList`, and `AlbumsPageList` then drop `Core*` whenever
`awaitingSubscribedRows` is true: the stored-feed hook is not ready, or ready feeds exist and
`useFullSubscribedChannels` has not finished. `useReadyAddByRSSFeeds` is ready on the server only
when the account has no Add by RSS follows. When it has follows, the first render returns
`isReady: false` because the read is IndexedDB inside `useEffect`. The completed HTML then has
no `/podcast/` links. If that read returns one or more feeds, the list stays hidden until the
client has walked every subscribed page. That walk is the multi-second gap. An account with no
follows already has the links in the HTML.

Episodes, tracks, and livestreams do the same hide on the pages that mix stored items (episodes
and tracks: Recent page 1 and the last Top page; livestreams: page 1).

`useChannelUnseenBadges` does not hide rows. Leave it alone. Badges still fill in after paint (R23).

## The change

### Leave these alone

- No `loading.tsx` and no skeletons (R20).
- Do not edit `apps/web/src/app/_media-lists/mediaListSsr.ts` or any `*ListSsr.ts` loader.
- Do not edit `useReadyAddByRSSFeeds`, `useSubscribedAddByRSSItems`,
  `useUpcomingAddByRSSLivestreams`, or `useFullSubscribedChannels`. The first publish is still the
  IndexedDB read. The follow-stub refresh still runs after that and publishes again only when the
  ready set changed. The full subscribed walk still requests pages one after another, and it still
  starts when `isMerged` (or, on podcasts, when the filter term is non-empty).
- Do not edit `mergeSubscribedChannelEntries` or `mergeSubscribedItemEntries`.
- Browse is the same render as today. Every new wait is under `scope === 'subscribed'`.
- The Subscribed podcast row stays an `<a href="${ROUTES.PODCAST}/${id_text}">` from
  `podcastListItemFromChannel` / `CorePodcastNodes`. The server-page branch passes `channels` and
  leaves `items` undefined, which is the branch that emits those links on the server.

### `subscribedListPaint.ts`

Named exports. One pure function for the three channel lists, one for the three item lists.

```typescript
export type ChannelListPaint =
  | 'directory'
  | 'empty-wait'
  | 'server-page'
  | 'provisional-merge'
  | 'final-merge';

export function channelListPaint(input: {
  subscribed: boolean;
  serverRowCount: number;
  feedsReady: boolean;
  feedCount: number;
  fullListReady: boolean;
}): ChannelListPaint {
  if (!input.subscribed) {
    return 'directory';
  }
  if (input.serverRowCount === 0 && !input.feedsReady) {
    return 'empty-wait';
  }
  if (input.feedsReady && input.feedCount > 0 && input.fullListReady) {
    return 'final-merge';
  }
  if (input.feedsReady && input.feedCount > 0 && !input.fullListReady) {
    return 'provisional-merge';
  }
  return 'server-page';
}

/** True only while a mixing page has no server rows and the stored read is unfinished. */
export function itemListEmptyWait(input: {
  subscribed: boolean;
  serverRowCount: number;
  feedsReady: boolean;
  pageMixesStoredItems: boolean;
}): boolean {
  return (
    input.subscribed &&
    input.pageMixesStoredItems &&
    input.serverRowCount === 0 &&
    !input.feedsReady
  );
}
```

`channelListPaint` does not take the filter term. An active podcast filter does not change this
result and does not add a spinner. `PodcastsPageList` applies the term to the rows this function
already chose. That is the podcasts-only section.

Vitest cases:

- Browse (`subscribed: false`) is `'directory'` even when `feedsReady` is false and the server
  page is empty.
- Subscribed, server rows, feeds not ready → `'server-page'`.
- Subscribed, server rows, feeds ready, `feedCount === 0` → `'server-page'`.
- Subscribed, server rows, feeds ready, `feedCount > 0`, full list not ready →
  `'provisional-merge'`.
- Same with the full list ready → `'final-merge'`.
- Subscribed, `serverRowCount === 0`, feeds not ready → `'empty-wait'`.
- Subscribed, empty server page, feeds ready, `feedCount > 0`, full list not ready →
  `'provisional-merge'`.
- Subscribed, empty server page, feeds ready, `feedCount === 0` → `'server-page'`.
- `itemListEmptyWait` is true only for subscribed + mixing page + empty server page + feeds not
  ready. It is false when the server page has rows, when the page does not mix, when the scope is
  not subscribed, and when the read is already ready.

### Podcasts, artists, and albums

In each of `PodcastsPageList`, `ArtistsPageList`, and `AlbumsPageList`:

Call `channelListPaint` with `subscribed: scope === 'subscribed'`, `serverRowCount: channels.length`,
`feedsReady: addByRSS.isReady`, `feedCount: addByRSS.feeds.length`, `fullListReady: fullList.isReady`.

Delete `awaitingSubscribedRows`. The spinner is:

```typescript
isLoading || paint === 'empty-wait'
```

`isLoading` is the page context flag for the server list request (page or sort change). Do not
pass `fullList.isLoading`. A painted page stays painted while the walk runs.

Render:

- `'directory'` and `'server-page'`: `Core*` with `channels`, `items` undefined, and server paging
  (`page` / `setFilterParams`). This is the first HTML for a signed-in podcasts page that has rows
  and an empty term. A non-empty podcast term is the exception in the podcasts-only section: that
  page is narrowed locally instead of using server paging.
- `'provisional-merge'`: `mergeSubscribedChannelEntries` of the **current `channels` page** plus
  `addByRSS.feeds`. Do not pass `fullList.channels` here. Until the walk finishes that array is
  empty and would drop the server rows. Slice with `selectFilteredSubscribedPage`
  (`page: localPage`, `pageSize: PAGINATION.DEFAULT_LIMIT`). Artists and albums pass `term: ''`.
  Podcasts pass `trimmedTerm`. Pass the slice as `items`, and use local paging.
- `'final-merge'`: the same merge, but the server side is `fullList.channels`. Slice the same way,
  with that same term. This replaces the provisional list and is the re-sort.
- `'empty-wait'`: render no `Core*` and no `HowToStartInfo`. The overlay spinner is the only body.

`HowToStartInfo` stays gated on `addByRSS.isReady` (podcasts also keep `!showSubscribeMessage`).
Pass the merged array for a provisional or final merge, and `channels` otherwise, so a non-empty
mix does not show the how-to-start message. During `'empty-wait'` the gate is closed, which is
what keeps a feed-only library from flashing that message.

On the false → true transition of `fullList.isReady`, call `setLocalPage(1)` once (a ref). Keep
the existing reset on range, sort, and (podcasts) the filter term. After the transition, local
paging of the final list works as it does today.

The Add by RSS refresh needs no new code. The merge `useMemo` already depends on `addByRSS.feeds`.
When the hook publishes a changed set, the list re-sorts. Do not wait for that second publish
before showing the provisional merge.

Replace the "Hold the server page…" comments with a comment that matches the code: the server
page paints immediately, stored feeds mix into that page when the read returns, and the full
walk re-sorts in the background. The spinner is only for an empty server page whose stored feeds
are still unknown. On podcasts, the same comment says a non-empty filter term narrows those rows
before the full list is ready, and that the results count and the no-matches message wait for
that list.

Podcasts-only, on top of that (R35):

- `showSubscribeMessage` still renders `SignedOutHomeEmpty` and skips `Core*`. Signed out has
  `feedsReady === true` from the inactive hook, so the paint is `'server-page'`, not
  `'empty-wait'`.
- Do not edit `podcastsFilter.ts` or `PodcastsFilterInput`. The filter field stays mounted.
  `trimmedTerm`, `isFiltering` (`scope === 'subscribed' && trimmedTerm !== ''`), `isMerged`,
  `isLocalPaging` (`isMerged || isFiltering`), and the `filtered` / `mergedSlice` memos stay.
  The walk still starts when the term is non-empty. Do not change `filterParams.page` when the
  term changes. Clearing the term still returns to the server page already in `channels`.
- `showFilteredOnly` becomes `isFiltering && !isMerged && fullList.isReady`. Without the
  `fullList.isReady` check it would pass `fullList.channels`, which is empty until the walk
  finishes, and the server page would disappear.
- The helper for the early slice and the complete slice is `selectFilteredSubscribedPage`
  (`podcastsFilter.ts`). Its matcher is `matchesTitleFilter` from `@podverse/helpers`: a
  case-insensitive substring of `title`, and of that title with a leading "a", "an", or "the"
  removed. Do not add a second compare. Each call passes `trimmedTerm`, `localPage`, and
  `pageSize: PAGINATION.DEFAULT_LIMIT` (60). The calls differ only in the array.
- While `isFiltering && !fullList.isReady`, narrow the rows already on screen. Do not read
  `filtered` or `mergedSlice` for those rows.
  - Paint `'server-page'`: call the helper with the server `channels` page. Pass the returned
    `channels` as `Core*` `channels` and leave `items` undefined, so the row stays
    `<a href="${ROUTES.PODCAST}/${id_text}">`. Page with `setLocalPage`, the helper's `page`, and
    its `totalPages`. Do not call `setFilterParams`.
  - Paint `'provisional-merge'`: the slice above, with `trimmedTerm`. Pass it as `items`.
  - Paint `'empty-wait'`: no rows to narrow. The overlay stays. Render no `Core*` and no
    `NoResults`.
- Paging rule for that narrowed page, which is the helper's own rule on the partial array. It
  pages the matches, not the source rows. `localPage` resets to 1 when `trimmedTerm` changes
  (the effect already in `PodcastsPageList`) and again when `fullList.isReady` goes from false
  to true (the ref above). A page past the last match page is clamped to that page. Zero matches
  is one page and an empty `channels` array. The server page is already one server page, so its
  matches fit on filtered page 1. A provisional merge can run past 60 rows; filtered page 2 is
  the second page of matches inside that merge, not page 2 of the library.
- The results count and the no-matches message stay blank for that early slice. Keep
  `<p data-testid="podcasts-filter-results-count">` mounted. Its text is `''` until
  `fullList.isReady`, then `tSubscriptions('filter.results_count', { count: matchCount })`.
  The class stays `isFiltering ? styles.resultsCount : styles.resultsCountIdle`.
  `showNoFilterMatches` stays `isFiltering && fullList.isReady && matchCount === 0`, and
  `NoResults` keeps `tSubscriptions('no_filter_matches')`. `matchCount` stays the complete
  result: `mergedSlice.matchCount` when `showMergedList`, otherwise `filtered.matchCount`.
  Ignore the early slice's `matchCount`, including 0. That 0 must not render `NoResults`, must
  not change `channelListPaint` (it still uses the unfiltered `channels.length`), and must not
  turn the overlay on. The overlay is still `isLoading || paint === 'empty-wait'`.
  `fullList.isLoading` stays out of it. A narrowed `'server-page'` or `'provisional-merge'`
  has no spinner.
- `HowToStartInfo` keeps the unfiltered rows from the paragraph above: the provisional or final
  merge array, or `channels` when the paint is not a merge. Do not pass the narrowed slice. A
  term that matches nothing on screen then does not show the how-to-start message while
  subscriptions exist. `totalPages` stays the server `totalPages` until `showMergedList`, then
  `mergedSlice.totalPages`.
- When `fullList.isReady`, stop using the partial array. No feeds: `showFilteredOnly` renders
  `filtered` (`selectFilteredSubscribedPage` of `fullList.channels`) as `channels`, with
  `setLocalPage`. Feeds: the `'final-merge'` slice, which already passed `trimmedTerm`, as
  `items`. The count and `NoResults` use that complete `matchCount`.
- Ordered `Core*` branch, after `showSubscribeMessage` and `'empty-wait'` have already skipped
  it. `narrowServerPage` is `isFiltering && !fullList.isReady && paint === 'server-page'`.
  1. `narrowServerPage`: the server-page slice above.
  2. `'provisional-merge'` or `'final-merge'`: that paint's slice as `items`.
  3. `showFilteredOnly`: `filtered.channels` as `channels`.
  4. Otherwise `'server-page'` or `'directory'`: unfiltered `channels`, server paging.
- Vitest, in `describe('selectFilteredSubscribedPage')` inside `podcastsFilter.test.ts`. Import
  `PAGINATION` from `@podverse/helpers`. `page` is 1 and `pageSize` is `PAGINATION.DEFAULT_LIMIT`
  in both cases. Titles go through the file's existing `channels()` helper.
  - `returns the same matches, in source order, for a term applied to the on-screen rows and to the full list`.
    On-screen titles `The Daily`, `Marketplace`. Full list is those two plus `Daily News Hour`.
    Term `daily`. The on-screen call returns `['The Daily']` and `matchCount` 1. The full-list
    call returns `['The Daily', 'Daily News Hour']` and `matchCount` 2. `Marketplace` is in
    neither result. Both calls go through `matchesTitleFilter`, source order is kept, and a title
    that was not on screen is absent from the early call. The existing case
    `matches a title the user typed without its leading article` stays as the article case.
  - `returns an empty page when the on-screen rows miss, and the same term finds the later row in the full list`.
    On-screen titles `First Page Alpha`, `First Page Beta`. Full list adds
    `Second Page Only Show`. Term `second page`. The on-screen call returns `channels` `[]`,
    `matchCount` 0, `totalPages` 1, and `page` 1. The full-list call returns
    `['Second Page Only Show']` and `matchCount` 1. The component must not publish that early
    `matchCount`.

Artists and albums have no filter term and no `SignedOutHomeEmpty`. They use the same paint
switch and the same spinner. Keep `showSubscribeMessage` passed through to `Core*` as it is now.

### Episodes, tracks, and livestreams

Stop returning null while the stored read is in flight when the server page has rows.

Episodes and tracks, `pageMixesStoredItems` (this is the condition already on `awaitingAddByRSS`,
without `!addByRSS.isReady`):

```typescript
sort !== null &&
  ((sort === 'recent' && page === 1) || (sort === 'top' && page === totalPages))
```

`sort` is the local `recent | top | null` value already in those files. Livestreams:

```typescript
scope === 'subscribed' && loggedInAccount !== null && filterParams.page === 1
```

`emptyWait = itemListEmptyWait({ subscribed: scope === 'subscribed', serverRowCount: items.length, feedsReady: addByRSS.isReady, pageMixesStoredItems })`.

Delete `awaitingAddByRSS`. Spinner is `isLoading || emptyWait`. Render `Core*` unless
`shouldShowBrowseEmptyMessage` (browse only, unchanged) or `emptyWait`. Leave `entries` as they
are: `undefined` until the stored items exist, then the existing merge. `CoreSubscribedItemPage`
renders `items` when `entries` is undefined and the merged entries once they arrive, which is the
re-sort. Do not add a full-list walk to these chips.

`HowToStartInfo` on episodes and tracks stays `type === 'subscribed' && addByRSS.isReady`.
Livestreams stays `scope === 'subscribed' && !loggedInAccount`. An empty mixing page therefore
shows the spinner instead of the empty copy, then the stored rows or the real empty state when
the read finishes.

Replace the "Hold those rows…" / "feed-only list" comments with a comment that the server rows
stay on screen during the stored read, and the spinner is only the empty mixing page.
