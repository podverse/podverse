**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Stats range menu label keys

Podcast detail, album detail, and library playlists each keep a private map of the four stats-range tokens to the menu catalog keys. That map is already `BROWSE_RANGE_MENU_LABEL_KEYS`. Home's sort chip already uses it for the menu label.

## Rows

R49, R50, R51

## Runs after

none

## Files

- apps/mobile/src/screens/browse/browseTypes.test.ts
- apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx
- apps/mobile/src/screens/album/AlbumDetailScreen.tsx
- apps/mobile/src/screens/library/LibraryPlaylistsScreen.tsx

## Tests

Add one case to the existing `describe('browseTypes')` in `browseTypes.test.ts` before editing the three screens. Import `BROWSE_RANGE_MENU_LABEL_KEYS` from `./browseTypes` next to the other value imports in that test. Do not change the existing assertions.

```typescript
expect(BROWSE_RANGE_MENU_LABEL_KEYS).toEqual({
  'all-time': 'filters.range.all_time',
  day: 'filters.range.day',
  month: 'filters.range.month',
  week: 'filters.range.week',
});
```

No API integration test. No Playwright spec. No Maestro flow. The range chips still render through `t(...)`.

## Release scratchpad

none

## Issue

none

## What stays

`BROWSE_RANGE_LABEL_KEYS` in `browseTypes.ts` is the short label. Its `all-time` key is `features.browse.range_all_time`. Home and Browse pass that map as `shortLabel`. Do not point these three screens at it. Do not edit `HomeSortChip.tsx` or `BrowseSortChip.tsx`. Do not edit `browseTypes.ts`.

`PodcastDetailRange` and `AlbumDetailRange` in `apps/mobile/src/prefs/detailListPrefs.ts` are `QueryParamsStatsRange`. `BrowseRangeOption` is the same type. Do not edit the prefs file.

## Change

Delete the private `RANGE_LABEL_KEYS` constant in each screen. Import `BROWSE_RANGE_MENU_LABEL_KEYS` from `../browse/browseTypes`.

Replace each `t(RANGE_LABEL_KEYS[...])` with `t(BROWSE_RANGE_MENU_LABEL_KEYS[...])`. Keep the argument name that file already uses (`option` on podcast and album, `range` on playlists).

Anchors:

- `PodcastDetailScreen.tsx`: the `RANGE_LABEL_KEYS` constant beside `SORT_LABEL_KEYS`, and `rangeOptions` where `PODCAST_DETAIL_RANGE_OPTIONS.map` sets `label`.
- `AlbumDetailScreen.tsx`: the `RANGE_LABEL_KEYS` constant beside `TRACK_SORT_LABEL_KEYS`, and `rangeOptions` where `ALBUM_DETAIL_RANGE_OPTIONS.map` sets `label`.
- `LibraryPlaylistsScreen.tsx`: the `RANGE_LABEL_KEYS` constant beside `SORT_LABEL_KEYS`, and `rangeOptions` where `PLAYLIST_LIST_RANGE_OPTIONS.map` sets `label`.

Leave each screen's `SORT_LABEL_KEYS` where it is. Those maps are not the same set of tokens.
