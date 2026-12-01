**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R7, R8, R30

## Runs after

31, 40

## Files

packages/orm/src/services/clip.ts
packages/orm/src/services/stats/popularity/statsPopularityClip.ts
apps/api/src/controllers/clip.ts
packages/helpers-requests/src/api/clip/clip.ts
apps/api/openapi.yml
apps/api/src/test/directory-filter-clip-query.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-clip-query.integration.test.ts`. Same public channel seed as `apps/api/src/test/channel-search-title.integration.test.ts`, plus a public clip the way `apps/api/src/test/removed-content.integration.test.ts` inserts `clip` (`sharable_status_id` Public, an item on that channel, a title). No Meilisearch.

- `GET /clip/public/recent?medium=av&page=1&q=` returns a public clip whose title contains the term, case-insensitively, on a public `av` feed. An unlisted clip with the same title is absent. A public clip on a feed with `public_visible` false is absent. `%` and `_` match literally.
- `GET /clip/public/category/recent` with a `q` ignores that term. A public clip in the category is returned when its title does not contain the term. A public clip outside the category is absent. The route does not 400, because `q` is stripped. Do not assert an engine call. Do not assert a title match on this route.
- `ClipService.getManyPublic` with `idTexts` returns that order and drops a private clip.

No Playwright spec. No Maestro flow.

## Release scratchpad

## Directory filter on clips

- Surfaces: api
- Change: The public clip lists `GET /clip/public/recent`, `GET /clip/public/oldest`, and `GET /clip/public/top` accept `q` and match `clip.title`. Those three use the directory filter engine when it is on. The three `GET /clip/public/category/*` lists ignore `q` and stay the category list that already ships. No new index on `title`.
- Who notices: API clients of those three public clip lists. Category clip lists, subscribed clip lists, and per-channel or per-item clip lists stay as they are.
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Clips on browse. The column is `clip.title` only. Follow plan 40's locked behavior. Do not edit the query module or `directoryFilterTerm.ts`.

`packages/orm` must not import the engine package.

## Hooks

Plan 31 adds notes in `ClipService.create`, `ClipService.update`, and `ClipService.delete`. Do not edit those methods. Do not remove a `noteDirectoryFilter` or `flushDirectoryFilterPending` call. This plan edits `getManyPublic` only in `clip.ts`.

## List SQL

`ClipService.getManyPublic` gains optional `titleTerm?: string` and `idTexts?: string[]` as a fourth argument.

- `titleTerm` only: `title: titleContains(titleTerm)` beside `sharable_status_id` Public and the parent feed's `public_visible`. Keep medium and `getChannelCategoryWhere`. Keep the caller's `skip`, `take`, and `order`.
- `idTexts`: `id_text In` those ids, drop `skip` and `take`, return `orderByIdTexts`. Keep Public, the feed predicate, and medium. Empty array returns `[]`.
- Neither: unchanged.

`StatsPopularityClipService.getManyPublic` is the Top column path. Add optional `titleTerm` and set `clip.title` to `titleContains(titleTerm)` inside `buildPublicWhere`, next to `sharable_status_id`. Do not replace the `item` feed predicate. The category id already flows through `getActiveFeedWhere`. The engine path does not call this service. Category top does not pass `titleTerm`. Do not add `titleTerm` to `getManyAndCountPublic`.

A category caller omits `titleTerm`. Leave the Public status check, the parent feed `public_visible` check, and the lack of a `channel_about` requirement as they are. A global term still matches `clip.title` through `titleContains` only.

There is no separate count probe on the public clip top handler beyond the page it already loads. If that handler uses only `getManyPublic`, that one method is enough. Do not add a title predicate to `getManyByChannelsAndCountPublic` or `getManyByItemAndCountPublic`.

## Controller

Spread `directoryFilterTermSchema` into:

- `getManyPublicRecent`
- `getManyPublicOldest`
- `getManyPublicTop`

Do not spread it into `getManyByCategoryPublicRecent`, `getManyByCategoryPublicOldest`, or `getManyByCategoryPublicTop`. Do not add it to subscribed, per-channel, or per-item handlers.

`term = readDirectoryFilterTerm` on the three public handlers only.

Public recent, oldest, and top: `skipEngine` false. Index `DIRECTORY_FILTER_INDEX.clips`. Filter `mediumIdClauses(getMediumIdArrayFromType(medium))`. `limit` and `offset` from `getPaginationParams`, not `pageLookaheadTake`.

- `list`: today's handler, including `resolvePageLookahead`.
- `column`: that handler plus `titleTerm`. Top passes `titleTerm` into `StatsPopularityClipService.getManyPublic`. Recent and oldest pass it into `ClipService.getManyPublic`.
- `hits`: `ClipService.getManyPublic` with `idTexts`, `category_id` null, the same medium, and the relations that handler already uses. `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`. Oldest and top do not re-apply their sort on this path.

Category handlers ignore `q`. Leave them on `mediumCategoryPageQuerySchema` and `mediumCategoryPageRangeQuerySchema`. `stripUnknown` removes `q`. Do not read `q`. Do not call `resolveDirectoryFilter`. Do not set `skipEngine`. Do not pass `titleTerm`. The category list, sort, and page count that already ship stay, including `resolvePageLookahead` on recent and oldest and `getManyAndCountPublic` on top.

## Requests

`reqClipGetManyPublicRecent`, `reqClipGetManyPublicOldest`, and `reqClipGetManyPublicTop` include `q` in the query params. `reqClipGetManyPublic` passes `q` only on the `global` branch. `QueryParamsGlobalRecent` and `QueryParamsGlobalTop` already allow `q?` from plan 40.

`reqClipGetManyByCategoryPublicRecent`, `reqClipGetManyByCategoryPublicOldest`, and `reqClipGetManyByCategoryPublicTop` do not send `q`. `reqClipGetManyPublic` does not pass `q` into those calls. `QueryParamsCategoryRecent` and `QueryParamsCategoryTop` do not gain `q`.

Omit `q` on subscribed.

## OpenAPI

Do not rewrite `apps/api/openapi.yml`. Add `$ref: "#/components/parameters/DirectoryFilterQuery"` on:

- `apiGetClipPublicRecent`
- `apiGetClipPublicOldest`
- `apiGetClipPublicTop`

Do not add it to `apiGetClipPublicCategoryRecent`, `apiGetClipPublicCategoryOldest`, `apiGetClipPublicCategoryTop`, or to subscribed, per-channel, or per-item clip operations.

## Do not

- Do not match a clip description.
- Do not index or filter category ids.
- Do not create an index on `clip.title`.
- Do not pass `titleTerm` on a category handler. Do not set `skipEngine` there. Do not add `DirectoryFilterQuery` to a category operation. Do not send `q` from a clip category request helper.
- Do not change the public-clip visibility rule. Do not change the column match for a global term.
