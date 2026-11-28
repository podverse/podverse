**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Subscribed item nodes

`SubscribedEpisodeNodes` and `SubscribedTrackNodes` take the same props and run the same visibility, list-context, and divider logic. The only differences are the list class and which row and grid components they render. Move that logic into one component. Each public component stays, and each caller stays.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Subscribed/SubscribedItemNodes.tsx
- apps/web/src/components/Subscribed/SubscribedItemNodes.test.tsx
- apps/web/src/components/Subscribed/SubscribedEpisodeNodes.tsx
- apps/web/src/components/Subscribed/SubscribedTrackNodes.tsx

## Tests

Add `SubscribedItemNodes.test.tsx` before changing the two public components. Import `SubscribedEpisodeNodes` and `SubscribedTrackNodes`. Use `render` and `cleanup` from `@testing-library/react`, and `vi.hoisted` for mock functions, the same way `apps/web/src/hooks/__tests__/useQueueResourceUpdateNowPlaying.test.tsx` hoists its mocks.

Mock `next-intl` so `useTranslations` returns `(key: string) => key`. These two components do not call it. The mock is there so a later import does not load the real catalog.

Mock these modules from this test file. Stubs record the props they receive and render a `data-testid`:

- `../Common/Podcast/Episode/CommonEpisodeNodes` — export `CommonEpisodeListItemRow`
- `../Common/Artist/Album/Track/CommonTrackNodes` — export `CommonTrackListItemRow`
- `../Common/Podcast/Episode/CommonEpisodeGridNode` — export `CommonEpisodeListGridNode`
- `../Common/Artist/Album/Track/CommonTrackGridNode` — export `CommonTrackListGridNode`
- `../AddByRSS/Podcast/Episode/AddByRSSEpisodeRow` — export `AddByRSSEpisodeRow`
- `../AddByRSS/Artist/Album/Track/AddByRSSTrackRow` — export `AddByRSSTrackRow`
- `../AddByRSS/Podcast/Episode/AddByRSSEpisodeGridCard` — export `AddByRSSEpisodeGridCard`
- `../AddByRSS/Artist/Album/Track/AddByRSSTrackGridCard` — export `AddByRSSTrackGridCard`

Do not edit those modules. The stubs only exist in the test.

Server and Add by RSS item fixtures may use `as unknown as` once each, the same fixture escape hatch as `useQueueResourceUpdateNowPlaying.test.tsx`. No other assertion. A server item needs `id` and `channel` (`null` when the case says the channel is missing). An Add by RSS item needs `id`, `idText`, `channelIdText`, `channelTitle`, `channelImageUrl`, and `bundle`.

Import `styles` from `../../styles/components/Common/List/ListNodes.module.scss`. `Divider` renders an `hr` (role `separator`).

Lock these results on `SubscribedEpisodeNodes`, then the same results on `SubscribedTrackNodes` except the rows class:

- Rows, one visible server entry: that server row stub is used, the Add by RSS row stub is not, and there is no separator. The episode rows root has class `styles.list`. The track rows root has class `styles.listTracks`.
- Rows, two visible entries: one separator. The separator is between them, so the last visible entry is not followed by a separator.
- Rows, server entry with `channel: null`, then an Add by RSS entry: the server row stub is not used. The Add by RSS row stub is used once. No separator.
- Rows, Add by RSS entry A (`id` `a`, `idText` `a-text`, `channelIdText` `feed-1`) then a visible server entry then Add by RSS entry B (`id` `b`, `idText` `b-text`, `channelIdText` `feed-2`): the Add by RSS row for A receives `listContext` `{ feedIdText: 'feed-1', itemIdTexts: ['a-text', 'b-text'], currentIndex: 0, sortOrder: 'recent' }`. The row for B receives `currentIndex: 1` and the same `feedIdText` and `itemIdTexts`. `showChannelInfo` is forwarded. `bundle`, `channelTitle`, `channelImageUrl`, `indexItem`, and `itemIdText` are the entry's own fields.
- Grid, those same three entries: no separator. The server grid stub receives the server item and its channel. The Add by RSS grid stub receives each Add by RSS item. The server row stub and the Add by RSS row stub are not used.
- `showChannelInfo={false}` is the value the server row stub and the Add by RSS row stub receive.

No API integration test. No Playwright spec. The rows, the grid cards, and the requests they make stay in their own components.

## Release scratchpad

none

## Issue

none

## Change

Create `SubscribedItemNodes.tsx` with named exports only. `'use client'`. No default export.

```tsx
export type SubscribedItemNodesProps = {
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
  listClassName: string;
  ServerRow: React.ComponentType<{
    channel: DTOChannel;
    item: DTOItem;
    showChannelInfo?: boolean;
  }>;
  AddByRssRow: React.ComponentType<{
    itemIdText: string;
    channelTitle: string;
    channelImageUrl?: string;
    bundle: AddByRSSItemIndexItem['bundle'];
    indexItem: AddByRSSItemIndexItem;
    listContext: AddByRSSListContextState;
    showChannelInfo?: boolean;
  }>;
  ServerGrid: React.ComponentType<{
    channel: DTOChannel;
    item: DTOItem;
    showChannelInfo?: boolean;
  }>;
  AddByRssGrid: React.ComponentType<{
    item: AddByRSSItemIndexItem;
    showChannelInfo?: boolean;
  }>;
};
```

`SubscribedItemEntry` comes from `../../utils/subscribed/mergeSubscribedItems`. `AddByRSSItemIndexItem` comes from `../../utils/addByRSS/types`. `AddByRSSListContextState` comes from `../../contexts/AddByRSSListContext`. `ViewSelectedOption` comes from `../ViewSelector/ViewSelector`. `DTOChannel` and `DTOItem` are `import type` from `@podverse/helpers`. `Divider` is a value import from `@podverse/ui`.

Copy the body of `SubscribedEpisodeNodes` into `export function SubscribedItemNodes`. Keep this filter, including the two comparisons:

```tsx
if (entry.source === 'add-by-rss') {
  return true;
}
return entry.item.channel !== undefined && entry.item.channel !== null;
```

Keep `addByRSSItems`, `itemIdTexts`, `feedIdText` (`addByRSSItems[0]?.channelIdText ?? ''`), and `addByRSSIndexById` (`new Map` of `item.id` to the index in `addByRSSItems`). A repeated id keeps the later index.

Rows root: `<div key="list" className={listClassName}>`. Grid root: `<div key="grid" className={styles.grid}>`, importing `styles` from `../../styles/components/Common/List/ListNodes.module.scss`. Keep `React.Fragment` with `key={entry.item.id}`. The separator condition stays `idx < visibleEntries.length - 1`. Any other `viewSelected` returns `null`.

Render `ServerRow`, `AddByRssRow`, `ServerGrid`, and `AddByRssGrid` as elements. Pass the same props the episode component passes today. `listContext.sortOrder` stays the literal `'recent'`.

`SubscribedEpisodeNodes` becomes a wrapper. Keep its props type and its export name. Pass `listClassName={styles.list}` and the episode row and grid components it imports today. `SubscribedTrackNodes` does the same with `styles.listTracks` and the track components. Delete the copied logic from both files. Keep `'use client'`.

## Do not

- Do not edit anything under `apps/web/src/components/AddByRSS` or `apps/web/src/app/add-by-rss`.
- Do not give the track list `styles.list`, or the episode list `styles.listTracks`.
- Do not drop a server row whose channel is missing by a different check. `null` and `undefined` are the only hidden server channels.
- Do not build `itemIdTexts` from `visibleEntries`. It is every Add by RSS entry, in `entries` order.
- Do not point `SubscribedLivestreamNodes` at this component. That component takes `SubscribedLivestreamEntry` and does not pass `viewSelected`.
