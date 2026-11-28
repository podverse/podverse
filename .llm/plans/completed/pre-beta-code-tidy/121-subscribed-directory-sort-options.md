**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Subscribed directory sort options

Podcasts, artists, albums, and profiles each build the same sort menu: A–Z, then Recent, then Top when the list type is subscribed, and Recent then Top otherwise. One function owns that menu. Each page function keeps its name and its callers.

## Rows

R34, R35, R36

## Runs after

none

## Files

- apps/web/src/utils/dropdownMenuItems.ts
- apps/web/src/utils/dropdownMenuItems.test.ts
- apps/web/src/app/_media-lists/podcasts/PodcastsPageDropdownConfig.ts
- apps/web/src/app/_media-lists/artists/ArtistsPageDropdownConfig.ts
- apps/web/src/app/_media-lists/albums/AlbumsPageDropdownConfig.ts
- apps/web/src/app/profiles/ProfilesPageDropdownConfig.ts

## Tests

Add cases to `apps/web/src/utils/dropdownMenuItems.test.ts` before switching the four page functions. That file already imports from `./dropdownMenuItems.js`. Add `sortOptionsWithAzWhenSubscribed` to that import. Do not change the `.js` specifier, and do not change the existing `buildSubscribedListFilterParams` assertions.

With `tFilters` as `(key: string) => key`:

- `sortOptionsWithAzWhenSubscribed('subscribed', tFilters)` is A–Z, Recent, Top, in that order: values `a_z`, `recent`, `top`, labels `sort.a_z`, `sort.recent`, `sort.top`.
- `sortOptionsWithAzWhenSubscribed('global', tFilters)` is Recent, then Top. No A–Z.
- `sortOptionsWithAzWhenSubscribed('category', tFilters)` is Recent, then Top. No A–Z.

No API integration test. No Playwright spec. The chip rows still call `getPodcastsPageSortOptions`, `getArtistsPageSortOptions`, `getAlbumsPageSortOptions`, and `getProfilesPageSortOptions`.

## Release scratchpad

none

## Issue

none

## Change

Append `sortOptionsWithAzWhenSubscribed` at the end of `apps/web/src/utils/dropdownMenuItems.ts`, after `buildSubscribedListFilterParams`.

```typescript
export function sortOptionsWithAzWhenSubscribed(
  type: string,
  tFilters: (key: string) => string
): { label: string; value: QueryParamsSubscribedFullSort }[] {
  const recentAndTop: { label: string; value: QueryParamsSubscribedFullSort }[] = [
    { label: tFilters('sort.recent'), value: 'recent' },
    { label: tFilters('sort.top'), value: 'top' },
  ];
  return type === 'subscribed'
    ? [{ label: tFilters('sort.a_z'), value: 'a_z' }, ...recentAndTop]
    : recentAndTop;
}
```

Add `QueryParamsSubscribedFullSort` to the existing `import type` from `@podverse/helpers-requests`. Leave the value import of `getValidQueryParam` and `QUERY_PARAMS_STATS_RANGE_VALUES` on its own line.

Each of these four functions becomes `return sortOptionsWithAzWhenSubscribed(type, tFilters)`. Keep the parameter names, the parameter types, and the return type annotation each function has today:

- `getPodcastsPageSortOptions` in `PodcastsPageDropdownConfig.ts`. `type` stays `QueryParamsSubscribedType`.
- `getArtistsPageSortOptions` in `ArtistsPageDropdownConfig.ts`. `type` stays `QueryParamsSubscribedMusicType`.
- `getAlbumsPageSortOptions` in `AlbumsPageDropdownConfig.ts`. `type` stays `QueryParamsSubscribedMusicType`.
- `getProfilesPageSortOptions` in `ProfilesPageDropdownConfig.ts`. `type` stays `QueryParamsSubscribedType`.

Each file already imports `buildSubscribedListFilterParams` from `dropdownMenuItems`. Add `sortOptionsWithAzWhenSubscribed` to that value import. Profiles imports from `../../utils/dropdownMenuItems`. The three media-list files import from `../../../utils/dropdownMenuItems`.

Do not edit `resolvePendingMediaListChrome.ts`, the chip rows, or `get*PageFilterParams`.

## Do not

- Do not add `oldest` to this menu. `QUERY_PARAMS_SUBSCRIBED_FULL_SORT` includes `oldest`. This menu does not.
- Do not use this function for episodes, clips, or tracks. Those menus are Recent and Top for every type, with no A–Z, and episodes is already the function clips calls.
- Do not use this function for playlists. A public playlists list is Recent then Top. Any other playlists type is Top, A–Z, Recent, Oldest.
- Do not change `getPodcastsPageFilterParams`. Its subscribed default is A–Z when the session is valid, and Recent otherwise. Artists, albums, and profiles pass different subscribed defaults. Those functions stay as they are.
