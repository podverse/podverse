**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R7, R8, R30

## Runs after

31, 40

## Files

packages/orm/src/services/item/item.ts
packages/orm/src/services/stats/popularity/statsPopularityItem.ts
apps/api/src/controllers/item.ts
apps/api/src/controllers/liveItem.ts
packages/helpers-requests/src/api/item/item.ts
packages/helpers-requests/src/api/liveItem/liveItem.ts
apps/api/openapi.yml
apps/api/src/test/directory-filter-item-query.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-item-query.integration.test.ts`. Start the test app the way `apps/api/src/test/item-description.integration.test.ts` does, and insert `feed_policy` the way `apps/api/src/test/channel-search-title.integration.test.ts` does (`public_visible` true, `channel_about` present). No Meilisearch.

- `GET /item/global/recent?medium=av&page=1&q=` matches an active item title on a public `av` channel, case-insensitively. An item with a `live_item` row is absent. An item on a feed with `public_visible` false is absent. `%` and `_` in the title match literally.
- `GET /item/global/recent?medium=music&page=1&q=` matches an item on a Music channel and does not return the `av` item from the case above when their titles differ.
- `GET /live-item/global/upcoming?medium=all&page=1&q=` matches an item that `getManyUpcomingLiveItems` already returns, by `item.title`. An item with no `live_item` row is absent. An id passed to `getManyUpcomingLiveItems` as `idTexts` that sits outside the upcoming window is dropped, and the survivors come back in the given id order. This list has no category.
- `GET /item/category/recent?medium=av&page=1&category=arts&q=` and `GET /item/category/top?medium=av&page=1&category=arts&range=week&q=` ignore `q`. With only the rows this test inserts, each response matches the same request without `q`, and `q` does not return 400. An item in that category whose title does not contain the term is still returned. An item outside the category whose title contains the term is absent. For category top, give the in-category item a `stats_popularity_item` week count above zero, which that list already requires before it returns a row.
- `getManySubscribedUpcoming` does not read `q` and does not pass `titleTerm` or `idTexts`. No HTTP assertion on that route.

No Playwright spec. No Maestro flow.

## Release scratchpad

## Directory filter on episodes, tracks, and livestreams

- Surfaces: api
- Change: `GET /item/global/recent` and `GET /item/global/top` accept `q` and match `item.title`. Episodes are `medium=av` and tracks are `medium=music`; a normal item list still omits rows that have a live item. `GET /item/category/recent` and `GET /item/category/top` ignore `q` and keep the category list. `GET /live-item/global/upcoming` has no category and accepts `q`, matching `item.title` inside the upcoming window. Global lists use the directory filter engine when it is on. No new index on `title`.
- Who notices: API clients of the global item lists and the upcoming livestream list. Category item lists, subscribed lists, and per-channel item lists stay as they are.
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Episodes and tracks are the public item lists. Livestreams are `getManyUpcomingLiveItems`. Follow plan 40's locked behavior. Do not edit the query module or `directoryFilterTerm.ts`.

Item category recent and category top ignore `q`. Do not pass `titleTerm` on `getManyCategoryRecent` or `getManyCategoryTop`. Do not add `DirectoryFilterQuery` to those operations. `reqItemGetMany` does not send `q` on the category branches. Global recent and global top still accept `q`. The upcoming livestream list has no category and still accepts `q`.

`packages/orm` must not import the engine package.

## Hooks

Plan 31 adds notes in `ItemService.update`, `updateFlagStatus`, `updateManyFlagStatus`, and `deleteMany`, and a note in `LiveItemService.update`. Do not edit those methods. Do not remove a `noteDirectoryFilter` or `flushDirectoryFilterPending` call. This plan edits `getMany` and `getManyUpcomingLiveItems` only.

## Episodes and tracks

`ItemService.getMany` gains optional `titleTerm?: string` and `idTexts?: string[]` on `listOptions`.

- `titleTerm` only: `title: titleContains(titleTerm)` on the item `where`, beside the existing channel, flag, and `live_item` predicates. Keep `skip`, `take`, and `order`. The normal item type already sets `live_item.id` to null. Leave that.
- `idTexts`: `id_text In` those ids, drop `skip` and `take`, return `orderByIdTexts`. Keep medium, category, flag, `live_item`, and `excludeChannelIds`. Empty array returns `[]`.
- Neither: unchanged.

`StatsPopularityItemService.getMany` is the Top column path for a normal item (browse episodes and tracks). `loadRankedTopItems` is that caller. Add optional `titleTerm` to its list options and put `title: titleContains(titleTerm)` on the item entity inside `buildListWhere`. Do not replace the channel feed predicate.

A global request that also sends `liveItemType` uses `loadFilledTopItems` for Top. That fill calls `countRanked`, `getRankedItemIds`, the ranked `getMany`, and a recent `ItemService.getMany` pad. Pass `titleTerm` through all four so the pad is the same title match. Do not pass `titleTerm` into `getManyByChannel`, and do not pass it from subscribed, per-channel, or category callers of `loadFilledTopItems` or `loadRankedTopItems`. The engine path does not call the stats service.

Item handlers in `apps/api/src/controllers/item.ts`:

- Spread `directoryFilterTermSchema` into `getManyGlobalRecent` and `getManyGlobalTop` only. Recent is `mediumPageQuerySchema` plus optional `liveItemType`. Top is `mediumPageRangeQuerySchema` plus optional `liveItemType`. Subscribed handlers do not gain `q`.
- `getManyCategoryRecent` stays on `mediumCategoryPageQuerySchema` plus optional `liveItemType`. `getManyCategoryTop` stays on `mediumCategoryPageRangeQuerySchema` plus optional `liveItemType`. Neither spreads `directoryFilterTermSchema`. Joi `stripUnknown` drops `q`. Do not call `readDirectoryFilterTerm` or `resolveDirectoryFilter` from either handler. Do not set `skipEngine`. Do not pass `titleTerm`. The category id, sort, `resolvePageLookahead`, and `browseExcludeChannelIds` stay.
- Global: `term = readDirectoryFilterTerm`.
- Global, and the request did not send `liveItemType`: `skipEngine` false, index `DIRECTORY_FILTER_INDEX.items`, filter `mediumIdClauses(getMediumIdArrayFromType(medium))` plus `liveClause(false)`. Page `limit` and `offset` from `getPaginationParams`, not `pageLookaheadTake`.
- Global with `liveItemType` set: this is not the browse episodes list. Still accept `q`. `skipEngine` false, same index, `liveClause(true)` plus the medium clauses. Column path passes `titleTerm` into the live-item branch that handler already uses.
- Global `list`: today's body, including `browseExcludeChannelIds`.
- Global `column`: that body plus `titleTerm`.
- Global `hits`: `getMany` with `idTexts`, the same medium, `category_id` null, the same item type and live type, the same exclude ids, and the relations that handler already loads. `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`.

`reqItemGetMany` reads `q` from `QueryParamsGetManyPartial` and includes it only when `type === 'global'`, on `reqItemGetManyGlobalRecent` and `reqItemGetManyGlobalTop`. The `type === 'category'` calls, `reqItemGetManyCategoryRecent` and `reqItemGetManyCategoryTop`, do not include `q`. Omit it on subscribed. Do not add `q` to `QueryParamsCategoryRecent` or `QueryParamsCategoryTop`. Plan 40 already leaves it off those two types.

## Livestreams

`GET /live-item/global/upcoming` has no category. It still accepts `q`.

Browse calls `reqLiveItemGetManyUpcoming` with `type: 'global'` and `medium: 'all'`. `getMediumIdArrayFromType('all')` is null. The engine filter is `liveClause(true)` and no medium clause, even when the query medium is `all`.

`ItemService.getManyUpcomingLiveItems` gains optional `titleTerm?: string` and `idTexts?: string[]`.

- `titleTerm` only: `title: titleContains(titleTerm)` on both the live `where` and the pending `where`. Keep the live-then-pending split and the start-time order.
- `idTexts`: add `id_text In` to both wheres. Do not use `splitUpcomingLiveItemsPage`. Load the matching rows and return `orderByIdTexts`. The time window still drops an id outside it. Empty array returns `[]`.
- Subscribed upcoming passes `channelIds` and does not pass `titleTerm` or `idTexts`.

`LiveItemController.getManyGlobalUpcoming` spreads `directoryFilterTermSchema` into its schema. It already uses `.unknown(true)` on `mediumPageQuerySchema`; replace that handler's schema with the spread so `q` is an allowed key, and leave `getManySubscribedUpcoming` on the schema that does not list `q`.

- `skipEngine` false. Index `DIRECTORY_FILTER_INDEX.items`. Filter is only `liveClause(true)`.
- `list` and `column` use the upcoming method as today (`column` adds `titleTerm`), including `resolvePageLookahead`.
- `hits` calls `getManyUpcomingLiveItems` with `idTexts`, `channelIds: null`, and `mediumType: medium`. `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`.

`QueryParamsLiveItemUpcoming` in `packages/helpers-requests/src/api/liveItem/liveItem.ts` gains `q?: string`. `reqLiveItemGetManyUpcoming` includes `q` in the query only when `type === 'global'`. The subscribed path omits it.

## OpenAPI

Do not rewrite `apps/api/openapi.yml`. Add `$ref: "#/components/parameters/DirectoryFilterQuery"` on:

- `apiGetItemGlobalRecent`
- `apiGetItemGlobalTop`
- `apiGetLiveItemGlobalUpcoming`

Do not add it to `apiGetItemCategoryRecent` or `apiGetItemCategoryTop`. Do not add it to subscribed item or live-item operations, or to per-channel item operations.

## Do not

- Do not treat a livestream as a medium.
- Do not store or match `live_item` start and end in the engine. The upcoming method remains the row set.
- Do not create an index on `item.title`.
- Do not edit `LiveItemService.update`.
- Do not pass `titleTerm` from `getManyCategoryRecent` or `getManyCategoryTop`.
- Do not add `DirectoryFilterQuery` to those two operations.
- Do not send `q` from `reqItemGetMany` on the category branches.
