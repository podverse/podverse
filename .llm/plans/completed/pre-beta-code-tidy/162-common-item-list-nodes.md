**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Common item list nodes

`CommonEpisodeListNodes` and `CommonTrackListNodes` take the same props. `CommonEpisodeListItemRow` and `CommonTrackListItemRow` take the same props. Each pair filters, divides, and chooses a live row the same way. The differences are the rows class and the episode or track component used when the item is not live. Move that shell into one module. The four public exports stay, so `SubscribedEpisodeNodes`, `SubscribedTrackNodes`, `CoreEpisodeNodes`, and `CoreTrackNodes` stay.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Common/Item/CommonItemListNodes.tsx
- apps/web/src/components/Common/Item/CommonItemListNodes.test.tsx
- apps/web/src/components/Common/Podcast/Episode/CommonEpisodeNodes.tsx
- apps/web/src/components/Common/Artist/Album/Track/CommonTrackNodes.tsx

## Tests

Add `CommonItemListNodes.test.tsx` before editing the two node files. Import `CommonEpisodeListNodes`, `CommonEpisodeListItemRow`, `CommonTrackListNodes`, and `CommonTrackListItemRow`. Use `render` and `cleanup` from `@testing-library/react`, and `vi.hoisted` for recorded props.

Mock these modules from this test file. Stubs record props and render a test id:

- `../Podcast/Episode/CommonEpisodeRow` — export `CommonEpisodeListRow`
- `../Podcast/Episode/CommonEpisodeGridNode` — export `CommonEpisodeListGridNode`
- `../Artist/Album/Track/CommonTrackListRow` — export `CommonTrackListRow`
- `../Artist/Album/Track/CommonTrackGridNode` — export `CommonTrackListGridNode`
- `../../List/LiveItem/ListLiveItemRow` — export `ListLiveItemRow`

Item and channel fixtures may use `as unknown as DTOItem` and `as unknown as DTOChannel` once each. No other assertion. An item needs `id`. A channel needs `id_text`. A live item also needs `live_item` set to an object. Start from `createItem` in `apps/web/src/components/embed/__tests__/EmbedListRow.test.tsx` if a fuller object is required for the type.

Import list styles from `../../../styles/components/Common/List/ListNodes.module.scss`. Separators are `hr` elements.

Lock these results on the episode exports, then the same results on the track exports except the rows class:

- `CommonEpisodeListItemRow` with no `live_item`: `CommonEpisodeListRow` receives `channel`, `item`, `showChannelInfo`, and `playlist_id_text: null`. `ListLiveItemRow` is not used. The track row export does this with `CommonTrackListRow`.
- `CommonEpisodeListItemRow` with `live_item` set: `ListLiveItemRow` receives `channel`, `item`, that `live_item`, `showChannelInfo`, and `showLiveItemStatus` `true`. The regular row stub is not used. The track row export does the same.
- Nodes, `channel` set, `viewSelected` `'rows'`, three items: the rows root has class `styles.list` for episodes and `styles.listTracks` for tracks. Two separators. The third row has no separator after it. Every row receives the `channel` prop, not `item.channel`.
- Nodes, `channel` `null`, `viewSelected` `'rows'`, items with ids `1`, `2`, and `3`. Item `2` has no `channel`. Items `1` and `3` have channels `c1` and `c3`. Item `2` is not rendered. Both rendered rows get a separator, including the row for item `3`. That is two separators. The separator check is `idx < items.length - 1`, and `items.length` is still 3. The row for item `1` receives `c1`. The row for item `3` receives `c3`.
- Nodes, `viewSelected` `'grid'`: no separator. The grid stub receives the same channel choice as the rows case. The row stubs are not used.

No API integration test. No Playwright spec. Episode and track rows keep their own links, menus, and playback.

## Release scratchpad

none

## Issue

none

## Change

Create `CommonItemListNodes.tsx`. `'use client'`. Named exports only.

`CommonItemListItemRow` takes `channel: DTOChannel`, `item: DTOItem`, `showChannelInfo?: boolean`, and `RegularRow`. `RegularRow` accepts those three fields plus `playlist_id_text: null`.

Copy the live branch from `CommonEpisodeListItemRow`. When `item.live_item` is set, render `ListLiveItemRow` from `../../List/LiveItem/ListLiveItemRow` with `showLiveItemStatus`. Otherwise render `<RegularRow playlist_id_text={null} />`. Import `ListLiveItemRow` in this file only.

`CommonItemListNodes` takes `channel: DTOChannel | null`, `items: DTOItem[]`, `viewSelected: ViewSelectedOption`, `showChannelInfo?: boolean`, `listClassName: string`, `RegularRow`, and `GridNode`. `GridNode` accepts `channel: DTOChannel`, `item: DTOItem`, and `showChannelInfo?: boolean`.

Copy the filter from `CommonEpisodeListNodes` unchanged:

```tsx
const filteredItems = items.filter((item): item is DTOItem & { channel: DTOChannel } =>
  channel ? true : !!item.channel
);
```

`rowChannel` stays `channel || item.channel`. Rows use `<div key="list" className={listClassName}>`. The separator stays `idx < items.length - 1` inside the `filteredItems.map`. Grid uses `styles.grid` from `../../../styles/components/Common/List/ListNodes.module.scss` and `key={item.id}` on `GridNode`. Keep `React.Fragment` with `key={item.id}` on rows. Any other `viewSelected` returns `null`.

The row element inside the list is `CommonItemListItemRow` with that `RegularRow`. Do not call `RegularRow` from the list when the item is live. The item-row component already makes that choice.

`CommonEpisodeNodes.tsx` keeps `CommonEpisodeListItemRow` and `CommonEpisodeListNodes`. Each becomes a wrapper. The item row passes `RegularRow={CommonEpisodeListRow}`. The nodes pass `listClassName={styles.list}`, `RegularRow={CommonEpisodeListRow}`, and `GridNode={CommonEpisodeListGridNode}`. Keep the `EpisodeListNodesProps` and `CommonEpisodeListItemRowProps` types. Keep the export names.

`CommonTrackNodes.tsx` does the same with `CommonTrackListRow`, `CommonTrackListGridNode`, and `styles.listTracks`. Keep `CommonTrackListNodesProps` and `CommonTrackListItemRowProps` in that file. Do not import the episode types into the track file.

Delete the copied filter and the live branch from both files. Leave `CoreEpisodeNodes.tsx` and `CoreTrackNodes.tsx` as they are. They already forward to these exports.

## Do not

- Do not edit `apps/web/src/components/List`. Import `ListLiveItemRow`. Do not change that component.
- Do not compare the separator index to `filteredItems.length`. A filtered-out item still counts toward `items.length`, and the last rendered row then has a separator.
- Do not use `styles.list` for tracks or `styles.listTracks` for episodes.
- Do not merge `CommonEpisodeListRow` with `CommonTrackListRow`. Those rows differ in route, queue request, and download.
- Do not change `playlist_id_text={null}` or `showLiveItemStatus`.
