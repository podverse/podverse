**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# AV category list search params

Episodes and clips parse the chips-page query with the same schema and the same three branches, and both finish through `getEpisodesPageFilterParams`. Move that parser once. Each loader still calls its own API.

## Rows

R34, R35, R36

## Runs after

none

## Files

- apps/web/src/app/_media-lists/avCategoryListSearchParams.ts
- apps/web/src/app/_media-lists/avCategoryListSearchParams.test.ts
- apps/web/src/app/_media-lists/episodes/episodesListSsr.ts
- apps/web/src/app/_media-lists/clips/clipsListSsr.ts

## Tests

Add `apps/web/src/app/_media-lists/avCategoryListSearchParams.test.ts` before deleting the private parsers. Import `parseAvCategoryListSearchParams` from `./avCategoryListSearchParams` with an extensionless specifier. In `beforeEach`, call `bindWebListScreenDefaults` from `../../lib/listScreenDefaults` with both `browse` and `home` set to `{ chip: null, sort: null, view: null }`. Web unit tests run in jsdom, so that binding is what `configuredSort` reads. Do not mock `getConfig`. With those null sorts, both the browse default and the home default are `recent`.

`EpisodesFilterDefaults` and `ClipsFilterDefaults` are the same four fields. Pass either shape. These results are the ones the current episodes parser produces:

- Subscribed scope, authenticated, no cookie, query `page=3`, `type=global`, `sort=top`, `range=week`, `category=news`: `currentType` `subscribed`, `currentSort` `top`, `currentRange` `week`, `currentCategory` `null`, `currentPage` `3`. Subscribed scope forces the type and clears the category.
- Subscribed scope, authenticated, no cookie, `page` `['4', '9']`: `currentPage` is `4`. A repeated key uses the first value.
- Subscribed scope, authenticated, no cookie, `page=foo`: `currentPage` is `NaN`. `parseInt` is the page parser. Do not add an integer check in the test by expecting `1`.
- Browse scope, authenticated, no cookie, `page=2`, `type=global`, `sort=top`, and no range or category: `currentType` `global`, `currentSort` `top`, `currentRange` `week`, `currentCategory` `null`, `currentPage` `2`. Top with no range becomes the directory default `week` inside `getEpisodesPageFilterParams`.
- Browse scope, authenticated, no cookie, empty query: `currentType` `global`, `currentSort` `recent`, `currentRange` `null`, `currentCategory` `null`, `currentPage` `1`. A missing type on a signed-in browse parse becomes `subscribed`, and browse then rewrites that to `global`.
- Browse scope, not authenticated, no cookie, `type=subscribed`, `page=6`, `sort=top`: `currentType` `global`, `currentSort` `recent`, `currentRange` `null`, `currentCategory` `null`, `currentPage` `1`. The subscribed guard replaces the whole query with the signed-out fallback.
- Browse scope, authenticated, no cookie, `page=5`, `category=not-a-real-category`: the schema fails, so the page and the other fields are discarded. Result matches the empty signed-in browse query: global, recent, no range, no category, page `1`.

No API integration test. No Playwright spec. `loadEpisodesListProps` still calls `reqItemGetMany` with medium `av`. `loadClipsListProps` still calls `reqClipGetManyPublic` with medium `av`.

## Release scratchpad

none

## Issue

none

## Change

Create `apps/web/src/app/_media-lists/avCategoryListSearchParams.ts`. Move these three pieces out of `episodesListSsr.ts` without changing a branch:

- `searchParamsSchema` (page `parseInt`, `QUERY_PARAMS_SUBSCRIBED_TYPE`, `QUERY_PARAMS_SUBSCRIBED_PARTIAL_SORT`, `QUERY_PARAMS_STATS_RANGE_VALUES`, and `CATEGORY_MAPPING_KEYS`)
- `parseSearchParams`
- `guardedEpisodesParams`

Export the moved `parseSearchParams` as `parseAvCategoryListSearchParams`. Keep `guardedEpisodesParams` private in the new file. Keep the call to `getEpisodesPageFilterParams` from `./episodes/EpisodesPageDropdownConfig`, including the third argument `'subscribed'` or `'browse'`. Keep `guardSubscribedSsrFilter`. Keep `firstMediaListSearchParam` from `./mediaListSsr`.

Keep the existing `CATEGORY_MAPPING_KEYS as [string, ...string[]]` assertion on the category enum. Do not replace it.

The cookie argument is optional. When it is present, the fields are `type`, `sort`, `range`, and `category`, the same fields as `EpisodesFilterDefaults` and `ClipsFilterDefaults`. Do not import either interface. Both are assignable to that parameter.

`loadEpisodesListProps` and `loadClipsListProps` call `parseAvCategoryListSearchParams(scope, searchParams, ssr.canLoadPrivateSsrData, cookieDefaults)` and destructure `currentType`, `currentSort`, `currentRange`, `currentCategory`, and `currentPage` as they do today. Delete `searchParamsSchema`, `parseSearchParams`, `guardedEpisodesParams`, and `guardedClipsParams` from both loaders. Delete the clips imports of `getEpisodesPageFilterParams` and `EpisodesPageDropdownConfigCurrentParams`.

Leave the rest of each loader as it is: the cookie page key (`episodes`, `subscribed-episodes`, `clips`, `subscribed-clips`), the signed-out skip, the API method, the medium `'av'`, and the returned prop names (`ssrItems` or `ssrClips`).

## Do not

- Do not use this parser for podcasts. Podcasts uses the full sort list, its subscribed default is A–Z when the session is valid, and the filter term is parsed beside this query.
- Do not use this parser for artists, albums, or tracks. Those schemas have no category. Artists and albums use the full sort list and the music type list. Tracks uses the partial sort list. Plan 123 owns the artists and albums parser.
- Do not coerce a non-numeric page to `1`. Livestreams does that after its own page schema. Episodes and clips do not.
- Do not change `getEpisodesPageFilterParams` or `buildSubscribedListFilterParams`.
