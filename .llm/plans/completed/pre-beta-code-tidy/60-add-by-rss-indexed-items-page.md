**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R16, R17, R18

## Runs after

none

## Files

apps/web/src/components/AddByRSS/List/indexedItemsPage.ts
apps/web/src/components/AddByRSS/List/indexedItemsPage.test.ts
apps/web/src/components/AddByRSS/List/AddByRSSIndexedItemsPageClient.tsx
apps/web/src/app/add-by-rss/page.tsx
apps/web/src/components/AddByRSS/List/AddByRSSEpisodesPageClient.tsx
apps/web/src/components/AddByRSS/List/AddByRSSTracksPageClient.tsx

## Tests

Add `indexedItemsPage.test.ts` before changing the page clients. It is the characterization of the page-count rule both clients use today. No new Playwright spec: the requests, empty copy, and list nodes stay as they are. Do not add an operator command block.

## Release scratchpad

none

## Issue

none

## What this change is

`AddByRSSEpisodesPageClient` and `AddByRSSTracksPageClient` are one component written twice. A diff of the two files changes only:

- `mediumFilter`: `'podcast'` on episodes, `'music'` on tracks
- the list nodes: `AddByRSSEpisodesListNodes` or `AddByRSSTrackNodes`
- the empty message: `tMedia('podcast.no_episodes_found')` or `tMedia('music.no_tracks_found')`

Every other line matches, including sort, pagination, the index load, the fast first page, the background index build, and Check for Updates (`force: false`).

The directory episodes list is not this contract. Do not edit it. `AddByRSSListClient` still has episodes, artists, and tracks branches, and `apps/web/src/app/add-by-rss/page.tsx` never passes those resource types. Those branches load feeds, not this index page. Do not edit `AddByRSSListClient.tsx`.

## Page-count helper

Add `indexedItemsPage.ts` with this function and nothing else:

```typescript
export const indexedItemsPageTotalPages = (
  totalCount: number,
  pageSize: number
): number | null => {
  if (totalCount <= 0) {
    return null;
  }
  return Math.max(1, Math.ceil(totalCount / pageSize));
};
```

`null` means the caller leaves the list as the surrounding branch already does. A positive count is the `Math.max(1, Math.ceil(...))` expression both files use at three sites.

Write `indexedItemsPage.test.ts` first, with vitest `describe` / `it` / `expect`, importing from `./indexedItemsPage`:

- `totalCount` 0 returns null. `totalCount` -1 returns null.
- `totalCount` 1 and `pageSize` 20 returns 1.
- `totalCount` 20 and `pageSize` 20 returns 1.
- `totalCount` 21 and `pageSize` 20 returns 2.
- `totalCount` 40 and `pageSize` 20 returns 2.

## Shared page client

Add `AddByRSSIndexedItemsPageClient.tsx` with `'use client'`. Move the body of `AddByRSSEpisodesPageClient` into `AddByRSSIndexedItemsPageClient`. Keep hook order, the cancelled flag, the 250ms loading toast, `force: false`, and the `syncAddByRSSCacheWithServer` call before the index read.

Props:

```typescript
type AddByRSSIndexedItemsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  mediumFilter: 'podcast' | 'music';
  emptyMessageKey: 'episodes' | 'tracks';
  renderItems: (params: {
    items: AddByRSSItemIndexItem[];
    viewSelected: ViewSelectedOption;
    sort: AddByRSSListSortOrder;
  }) => JSX.Element;
};
```

`ViewSelectedOption` is the type `viewSelected` from `useLocalSettings` already has. Import it from the same module the list nodes use (`components/ViewSelector/ViewSelector`).

Pass `mediumFilter` into all four calls that are hardcoded today:

- `getAddByRSSItemsIndexPageOrEmpty` in the load effect, when the index already has rows
- `getFastAddByRSSItemsPage`
- `getAddByRSSItemsIndexPageOrEmpty` after `buildAddByRSSItemsIndex`
- `getAddByRSSItemsIndexPageOrEmpty` inside `handleCheckForUpdates`

Replace each `Math.max(1, Math.ceil(totalCount / ADD_BY_RSS_ITEMS_PAGE_SIZE))` with `indexedItemsPageTotalPages(totalCount, ADD_BY_RSS_ITEMS_PAGE_SIZE)`. When it returns null, keep the existing branch (do not set items or total pages from that result). When it returns a number, that number is `pageCount` / `totalPages`.

Page clamp stays only in the load effect, in both places that clamp today: the index hit and the background build. `if (page > pageCount) setPage(pageCount)`. `handleCheckForUpdates` does not clamp. Do not add a clamp there.

Empty message, inside the shared component, as a switch so `tMedia` keeps a literal key:

```typescript
const emptyMessage =
  emptyMessageKey === 'episodes'
    ? tMedia('podcast.no_episodes_found')
    : tMedia('music.no_tracks_found');
```

Use `emptyMessage` as the `NoResults` `message`. Render items with `renderItems({ items, viewSelected, sort })` in both places that render nodes today (inside `Pagination`, and the single-page branch). Pass `sort` through as `sortOrder` only inside the wrappers below.

Same file, two wrappers. They are the exports `page.tsx` already uses:

```typescript
export const AddByRSSEpisodesPageClient: React.FC<{
  chipsConfig: MediaListChipsConfig;
}> = ({ chipsConfig }) => (
  <AddByRSSIndexedItemsPageClient
    chipsConfig={chipsConfig}
    mediumFilter="podcast"
    emptyMessageKey="episodes"
    renderItems={({ items, viewSelected, sort }) => (
      <AddByRSSEpisodesListNodes items={items} viewSelected={viewSelected} sortOrder={sort} />
    )}
  />
);

export const AddByRSSTracksPageClient: React.FC<{
  chipsConfig: MediaListChipsConfig;
}> = ({ chipsConfig }) => (
  <AddByRSSIndexedItemsPageClient
    chipsConfig={chipsConfig}
    mediumFilter="music"
    emptyMessageKey="tracks"
    renderItems={({ items, viewSelected, sort }) => (
      <AddByRSSTrackNodes items={items} viewSelected={viewSelected} sortOrder={sort} />
    )}
  />
);
```

Do not export `AddByRSSIndexedItemsPageClient`.

## Call site and removals

In `apps/web/src/app/add-by-rss/page.tsx`, import `AddByRSSEpisodesPageClient` and `AddByRSSTracksPageClient` from `AddByRSSIndexedItemsPageClient`. Leave the `switch (chip)` arms as they are, including `key="episodes"` and `key="tracks"`.

Delete `AddByRSSEpisodesPageClient.tsx` and `AddByRSSTracksPageClient.tsx`. Nothing else imports them.

Styles import stays last in the new client file. Relative imports stay extensionless.
