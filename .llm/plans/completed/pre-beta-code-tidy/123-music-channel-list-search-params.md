**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Music channel list search params

Artists and albums parse the chips-page query with the same schema and the same three branches. The finish function is the only difference, and today those two finish functions apply the same filter arguments. Share the parser. Each loader still passes its own finish function and still calls `reqChannelGetMany` with its own medium.

## Rows

R34, R35, R36

## Runs after

none

## Files

- apps/web/src/app/_media-lists/musicChannelListSearchParams.ts
- apps/web/src/app/_media-lists/musicChannelListSearchParams.test.ts
- apps/web/src/app/_media-lists/artists/artistsListSsr.ts
- apps/web/src/app/_media-lists/albums/albumsListSsr.ts

## Tests

Add `apps/web/src/app/_media-lists/musicChannelListSearchParams.test.ts` before deleting the private parsers. Import `parseMusicChannelListSearchParams` from `./musicChannelListSearchParams` with an extensionless specifier. Pass `getArtistsPageFilterParams` from `./artists/ArtistsPageDropdownConfig` as `resolve`. In `beforeEach`, call `bindWebListScreenDefaults` from `../../lib/listScreenDefaults` with both `browse` and `home` set to `{ chip: null, sort: null, view: null }`. Do not mock `getConfig`. With those null sorts, `getArtistsPageFilterParams` uses `recent` for both the browse default and the home default.

`ArtistsFilterDefaults` and `AlbumsFilterDefaults` are the same three fields. These results are the ones the current artists parser produces:

- Subscribed scope, authenticated, no cookie, `page=2`, `type=global`, `sort=a_z`, `range=month`: `currentType` `subscribed`, `currentSort` `a_z`, `currentRange` `month`, `currentPage` `2`. The result has no `currentCategory`.
- Subscribed scope, authenticated, cookie `{ type: 'subscribed', sort: 'oldest', range: null }`, query `sort=nope`: the schema fails. `currentType` `subscribed`, `currentSort` `oldest`, `currentRange` `null`, `currentPage` `1`.
- Browse scope, authenticated, no cookie, empty query: `currentType` `global`, `currentSort` `recent`, `currentRange` `null`, `currentPage` `1`.
- Browse scope, not authenticated, no cookie, `type=subscribed`, `page=6`, `sort=top`: `currentType` `global`, `currentSort` `recent`, `currentRange` `null`, `currentPage` `1`.
- Subscribed scope, authenticated, no cookie, `page=foo`: `currentPage` is `NaN`.

No API integration test. No Playwright spec. Artists still requests medium `publisher-music`. Albums still requests medium `music`.

## Release scratchpad

none

## Issue

none

## Change

Create `apps/web/src/app/_media-lists/musicChannelListSearchParams.ts`. Move `searchParamsSchema`, `parseSearchParams`, and `guardedArtistsParams` out of `artistsListSsr.ts`. The schema is page `parseInt`, `QUERY_PARAMS_SUBSCRIBED_MUSIC_TYPE`, `QUERY_PARAMS_SUBSCRIBED_FULL_SORT`, and `QUERY_PARAMS_STATS_RANGE_VALUES`. There is no category field.

Export the parser as `parseMusicChannelListSearchParams`. Its last argument is `resolve`, with the same signature as `getArtistsPageFilterParams` and `getAlbumsPageFilterParams`:

```typescript
resolve: (
  params: {
    page: number;
    type: QueryParamsSubscribedMusicType | null;
    sort: QueryParamsSubscribedFullSort | null;
    range: QueryParamsStatsRange | null;
  },
  isValidAuthSession: boolean,
  scope: MediaListScope
) => {
  currentType: QueryParamsSubscribedMusicType;
  currentSort: QueryParamsSubscribedFullSort;
  currentRange: QueryParamsStatsRange | null;
  currentPage: number;
}
```

Replace each `getArtistsPageFilterParams(...)` call inside the moved body with `resolve(...)`. Keep the object that is passed, the `isAuthenticated` flag, and the scope string:

- Subscribed scope, including a failed parse: `resolve` with the parsed-or-cookie fields and `'subscribed'`. Page is the parsed page, or `1` when the schema fails.
- Browse scope, failed parse: `guardSubscribedSsrFilter` with page `1` and the cookie-or-session type, then `resolve` with `type: guarded.type ?? 'global'` and `'browse'`.
- Browse scope, successful parse: `guardedArtistsParams`, then `resolve` with that object and `'browse'`.

Keep the fallback `{ type: 'global', sort: null, range: null, page: 1 }`. Keep `firstMediaListSearchParam`. The cookie argument is optional. When present, its fields are `type`, `sort`, and `range`. Do not import `ArtistsFilterDefaults` or `AlbumsFilterDefaults`.

`loadArtistsListProps` calls the shared parser with `getArtistsPageFilterParams`. `loadAlbumsListProps` calls it with `getAlbumsPageFilterParams`. Delete the private schema and the private parse and guard functions from both loaders.

Leave each loader's cookie page key, medium, `reqChannelGetMany` call, `category: null` on that request, and returned `ssrChannels` as they are.

## Do not

- Do not hard-code `getArtistsPageFilterParams` inside the shared parser. The albums loader must pass `getAlbumsPageFilterParams`, so a later edit to one finish function still applies to that page's server parse and its client context together.
- Do not merge this parser with `parseAvCategoryListSearchParams` from plan 122. That schema has a category, the podcast type list, and the partial sort list, and it always finishes through `getEpisodesPageFilterParams`.
- Do not point tracks at this parser. Tracks uses `QUERY_PARAMS_SUBSCRIBED_PARTIAL_SORT` and `getTracksPageFilterParams`. `a_z` is a valid artists sort and an invalid tracks sort.
- Do not change `getArtistsPageFilterParams` or `getAlbumsPageFilterParams`. Plan 121 only changes their sort-option functions.
- Do not coerce a non-numeric page to `1`.
