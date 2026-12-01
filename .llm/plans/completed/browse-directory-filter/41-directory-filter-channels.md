**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R7, R8, R30

## Runs after

31, 40

## Files

packages/orm/src/services/channel/channel.ts
packages/orm/src/services/stats/popularity/statsPopularityChannel.ts
apps/api/src/controllers/channel.ts
packages/helpers-requests/src/api/channel/channel.ts
apps/api/openapi.yml
apps/api/src/test/directory-filter-channel-query.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-channel-query.integration.test.ts`. Same app harness and public-feed seed as `apps/api/src/test/channel-search-title.integration.test.ts` (`channel_about`, `feed_policy.public_visible`). No Meilisearch. The test env leaves the engine off, so HTTP covers the column path.

- `GET /channel/global/recent?medium=av&page=1&q=` with a term matches a public podcast-or-video channel title, case-insensitively. A channel whose `public_visible` is false is absent. A channel with no `channel_about` row is absent.
- A title that contains the characters `%` and `_` matches that exact term. A second public title that would match only if `%` were a wildcard is absent.
- `GET /channel/global/recent` with no `q` still returns the unfiltered page shape (`data`, `meta.page`, `meta.count`, `meta.limit`).
- `GET /channel/category/recent` and `GET /channel/category/top` with `q` return the same body as the same request without `q`. One public channel has a `channel_category` row for that category and a title that does not contain the term. A second public channel's title contains the term and has no `channel_category` row for that category. The first stays in the page. The second stays out. For category top, the in-category channel has a `stats_popularity_channel` count above zero for the requested range, so the page is not empty. The title match does not run on either category route.
- `ChannelService.getMany` with `idTexts` returns those channels in that order and drops an id whose feed is not public. It does not apply `skip`.

No Playwright spec. No Maestro flow.

## Release scratchpad

## Directory filter on podcasts, artists, and albums

- Surfaces: api
- Change: `GET /channel/global/recent` and `GET /channel/global/top` accept `q` and match `channel.title`. Those lists use the directory filter engine when the engine is on, then reload the public rows in that order. `GET /channel/category/recent` and `GET /channel/category/top` ignore `q`. A category request does not match `channel.title` for a term. No new index on `title`.
- Who notices: API clients of the two global lists. Category channel lists, subscribed channel lists, and `GET /channel/search/title` stay as they are.
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Podcasts, artists, and albums are the public channel lists. The medium the request already sends selects the rows: `av` (podcasts), `publisher-music` (artists), `music` (albums). This plan does not add a chip enum.

Follow plan 40's locked behavior and plan 30's contract for area D. Call `resolveDirectoryFilter` from the global handlers only. Do not edit `apps/api/src/lib/directoryFilter/query.ts` or `packages/orm/src/lib/directoryFilterTerm.ts`.

Category is not a search feature. `GET /channel/category/recent` and `GET /channel/category/top` ignore `q`. They do not query the engine, and they do not run a column match for a term. Category ids stay off the engine document and out of the engine filter. Global recent and global top still accept `q`.

`packages/orm` must not import the engine package.

## Hooks

Plan 31 adds `noteDirectoryFilter` in `ChannelService.update` and `ChannelService.getOrCreateByFeed`, and flush calls in feed policy and the parser. Do not edit those methods. Do not remove a `noteDirectoryFilter` or `flushDirectoryFilterPending` call. This plan edits `getMany` only in `channel.ts`.

## Column match

`ChannelService.getMany` gains optional `titleTerm?: string` and `idTexts?: string[]` on its existing `listOptions` argument.

- `titleTerm` set and `idTexts` omitted: add `title: titleContains(titleTerm)` to the existing `where`. Keep `channel_about`, `feed_policy.public_visible`, the medium ids, `excludeIds`, `skip`, and `take`. Keep the caller's `order`. Still spread `getChannelCategoryWhere(category_id)`. A global caller passes `category_id` null, and that spread adds nothing, so a global term is the title predicate on that where.
- `idTexts` set: `id_text` is `In` of those ids (at most 100). Keep visibility, medium, and `excludeIds`. Drop `skip` and `take`. Return `orderByIdTexts`. An empty array returns `[]` before the query. Ignore `titleTerm` on this path.
- Both omitted: the method is unchanged. Category recent uses this path and does not pass `titleTerm`, so its category predicate stays and no title predicate is added.

Pass `titleTerm` only from the global handlers. `getManyCategoryRecent` and `getManyCategoryTop` do not pass `titleTerm`. Do not call `getMany` or `loadRankedTopChannels` with a category id and a title term.

`StatsPopularityChannelService.getMany` gains an optional `titleTerm?: string` on `StatsPopularityListOptions`. Merge it inside the existing `channel` object as `title: titleContains(titleTerm)`. `mergeWhere` replaces a whole `channel` key. Do not pass the title as `config.where.channel`, or the feed predicate is lost. Omit the key when there is no term. `loadRankedTopChannels` is the only caller that passes it, and only for global top. Category top does not pass `titleTerm`. Leave `countRanked` and `getRankedChannelIds` without a title term. The engine path does not call this service.

`searchByTitle` stays the allowlist title search. Do not add `q` handling to `ChannelController.searchByTitle`. Do not change its SQL. Its local `escapeLikePattern` can stay.

## Controller

Spread `directoryFilterTermSchema` into the Joi object for these two handlers only:

- `getManyGlobalRecent` (today `mediumPageQuerySchema`)
- `getManyGlobalTop` (today `mediumPageRangeQuerySchema`)

Leave `getManyCategoryRecent` on `mediumCategoryPageQuerySchema` and `getManyCategoryTop` on `mediumCategoryPageRangeQuerySchema`. Do not spread `directoryFilterTermSchema` into those schemas. Joi strips `q` on those routes. Leave subscribed handlers on their current schemas, so `q` is stripped and those lists do not change.

Global handlers: `term = readDirectoryFilterTerm(req.query.q)` after validation. `skipEngine` is false. `indexUid` is `DIRECTORY_FILTER_INDEX.channels`. `filter` is `mediumIdClauses(getMediumIdArrayFromType(medium))`. `limit` and `offset` come from `getPaginationParams`. Do not pass `pageLookaheadTake` into `search`. Do not add a category id to `filter`.

- `list`: the handler body that ships today, including `browseExcludeIds` and `resolvePageLookahead`.
- `column`: that same body, with `titleTerm` on `getMany` (recent) or on `loadRankedTopChannels` (top). Top still uses the selected `range`. Pass `titleTerm` from `loadRankedTopChannels` into `StatsPopularityChannelService.getMany`. Global top does not use `loadFilledTopChannels`. Do not add `titleTerm` to the subscribed fill.
- `hits`: `getMany` with `idTexts`, the same medium, `category_id` null, the same `excludeIds`, and the relations that handler already uses (`channelGetManyRelations` for recent, `subChannelGetManyRelations` for top). `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`.

Category handlers: do not read `q`, do not call `readDirectoryFilterTerm`, do not call `resolveDirectoryFilter`, and do not set `skipEngine`. A selected category is not a reason for `skipEngine`. Do not pass `titleTerm`. The handler body that ships today stays, including `category_id`, `browseExcludeIds`, and `resolvePageLookahead`. A category request does not run a column match for a term.

## Requests

`reqChannelGetMany` destructures `q` from `QueryParamsGetMany`. When `params.q` is a string, include it on the objects passed to `reqChannelGetManyGlobalRecent` and `reqChannelGetManyGlobalTop`. Do not include `q` when it is absent. Do not pass `q` into `reqChannelGetManyCategoryRecent` or `reqChannelGetManyCategoryTop`. Category recent stays `page`, `medium`, and `category`. Category top stays `page`, `medium`, `range`, and `category`. Do not add `q` to `QueryParamsCategoryRecent` or `QueryParamsCategoryTop`. Omit `q` on every subscribed branch. The low-level functions already send their params object. Plan 40 added `q?` to `QueryParamsGlobalRecent` and `QueryParamsGlobalTop`.

## OpenAPI

Do not rewrite `apps/api/openapi.yml`. On these operations only, add a parameter `$ref: "#/components/parameters/DirectoryFilterQuery"` next to the existing parameters:

- `apiGetChannelGlobalRecent`
- `apiGetChannelGlobalTop`

Do not add `DirectoryFilterQuery` to `apiGetChannelCategoryRecent`, `apiGetChannelCategoryTop`, `apiGetChannelSearchTitle`, or the subscribed channel operations.

## Do not

- Do not match `channel_about.author`.
- Do not widen `music` to MusicL or add PodcastL to `av`.
- Do not create an index on `channel.title`.
- Do not edit the engine client, workers, or the indexer.
- Do not pass `titleTerm` from `getManyCategoryRecent` or `getManyCategoryTop`.
- Do not send `q` from the category branches of `reqChannelGetMany`.
- Do not store a category id. Do not put a category id in an engine filter.
