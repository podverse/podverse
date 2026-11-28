**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Common channel list nodes

`CommonPodcastListNodes`, `CommonArtistListNodes`, and `CommonAlbumListNodes` render the same rows and grid switch. Each item type differs. The shell only reads `item.id` and passes the item to that list's row and grid components. Move the shell into one component. The three public exports stay, so Add by RSS lists, search, and the artist pages stay.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Common/CommonChannelListNodes.tsx
- apps/web/src/components/Common/CommonChannelListNodes.test.tsx
- apps/web/src/components/Common/Podcast/CommonPodcastNodes.tsx
- apps/web/src/components/Common/Artist/CommonArtistNodes.tsx
- apps/web/src/components/Common/Artist/Album/CommonAlbumNodes.tsx

## Tests

Add `CommonChannelListNodes.test.tsx` before editing the three node files. Import the three public components. Use `render` and `cleanup` from `@testing-library/react`.

Mock the row and grid modules from this test file. Stubs render the item id:

- `./Podcast/CommonPodcastRow` and `./Podcast/CommonPodcastGridNode`
- `./Artist/CommonArtistRow` and `./Artist/CommonArtistGridNode`
- `./Artist/Album/CommonAlbumRow` and `./Artist/Album/CommonAlbumGridNode`

Items are `{ id: '1' }`, `{ id: '2' }`, and `{ id: '3' }` passed as the list's own item type with one `as unknown as` on the array. No other assertion. The shell only reads `id`. Separators are `hr` elements.

For each of the three public components:

- `viewSelected` `'rows'` and two items: both ids are shown, and there is one separator.
- `viewSelected` `'rows'` and three items: two separators. The last item is not followed by a separator.
- `viewSelected` `'grid'` and two items: both ids are shown, and there is no separator.

No API integration test. No Playwright spec. Podcast, artist, and album rows keep their own links and subtitles.

## Release scratchpad

none

## Issue

none

## Change

Create `CommonChannelListNodes.tsx`. `'use client'`. Named export `CommonChannelListNodes`. No default export.

```tsx
export function CommonChannelListNodes<T extends { id: string }>({
  items,
  viewSelected,
  Row,
  GridNode,
}: {
  items: T[];
  viewSelected: ViewSelectedOption;
  Row: React.ComponentType<{ item: T }>;
  GridNode: React.ComponentType<{ item: T }>;
}): React.ReactElement | null
```

`ViewSelectedOption` comes from `../ViewSelector/ViewSelector`. `Divider` comes from `@podverse/ui`. Import `styles` from `../../styles/components/Common/List/ListNodes.module.scss`.

Copy the body of `CommonPodcastListNodes`. Rows use `styles.listTight` and `key="list"`. Grid uses `styles.grid` and `key="grid"`. Keep `React.Fragment` with `key={item.id}`. The separator stays `idx < items.length - 1`. Render `<Row item={item} />` and `<GridNode key={item.id} item={item} />`. Any other `viewSelected` returns `null`.

Each public component keeps its props type and export name. It returns `CommonChannelListNodes` with its current row and grid components:

- `CommonPodcastListNodes` passes `CommonPodcastListRow` and `CommonPodcastListGridNode`.
- `CommonArtistListNodes` passes `CommonArtistListRow` and `CommonArtistListGridNode`.
- `CommonAlbumListNodes` passes `CommonAlbumListRow` and `CommonAlbumListGridNode`.

Delete the copied switch from the three files. Keep `'use client'`.

## Do not

- Do not edit `apps/web/src/components/AddByRSS`, `apps/web/src/app/add-by-rss`, `apps/web/src/app/search/SearchPageList.tsx`, or `apps/web/src/app/artist`. They import the public names.
- Do not point `CommonCombinedChannelNodes` at this component. That list renders `item.rowNode` and `item.gridNode` instead of a row component.
- Do not use `styles.list` or `styles.listTracks` here. These three lists use `styles.listTight`.
- Do not read title, href, or subtitle in the shell. `item.id` is the only field it uses.
