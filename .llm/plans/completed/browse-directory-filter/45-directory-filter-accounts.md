**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R7, R8

## Runs after

34, 40

## Files

packages/orm/src/services/account/account.ts
packages/orm/src/services/stats/popularity/statsPopularityAccount.ts
apps/api/src/controllers/account/account.ts
packages/helpers-requests/src/api/account/account.ts
packages/helpers-requests/src/api/queryParams.ts
apps/api/openapi.yml
apps/api/src/test/directory-filter-account-query.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-account-query.integration.test.ts`. Follow an existing account integration test for the fixture. Emails stay on `example.com`. No Meilisearch.

- `GET /account/recent?page=1&q=` returns a public account whose `account_profile.display_name` contains the term, case-insensitively. An account with a null display name is absent. A private account with that display name is absent. The response does not include username, email, or bio. `%` and `_` in the display name match literally.
- `GET /account/subscribed/recent` does not take `q` (Joi strips it). Do not assert that a subscribed list is filtered.
- `AccountService.getManyPublic` with `idTexts` returns that order and drops a private account.

No Playwright spec. No Maestro flow.

## Release scratchpad

## Directory filter on users

- Surfaces: api
- Change: `GET /account/recent` and `GET /account/top` accept `q` and match the public display name. They do not match username, email, or bio. With the directory filter engine on, those two lists use it and then reload the public profiles in that order. Subscribed account lists are unchanged. No new index on the display name.
- Who notices: API clients of the global profile lists.
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

The users chip is the global public profile list. `getManyPublic` already drops a null display name. The filter does not add those profiles back, and it does not match the UI word Anonymous. Follow plan 40's locked behavior. There is no category and no medium.

`packages/orm` must not import the engine package. Do not edit the query module or `directoryFilterTerm.ts`.

## Hooks

Plan 34 adds notes in `AccountService.update` and `AccountProfileService.update`. Do not edit those methods. Do not remove a `noteDirectoryFilter` or `flushDirectoryFilterPending` call. Do not note `create`. This plan edits `getManyPublic` only in `account.ts`.

## List SQL

`AccountService.getManyPublic` gains optional `titleTerm?: string` and `idTexts?: string[]` as a second argument.

- `titleTerm` only: inside the existing `account_profile` object, set `display_name: titleContains(titleTerm)`. Keep `Not(IsNull())` out of the way by using the `ILIKE` predicate alone when a term is set; a pattern of `%term%` does not match null. Keep `sharable_status_id` for the global profile type. Keep `skip`, `take`, and `order`.
- `idTexts`: `id_text In` those ids, drop `skip` and `take`, return `orderByIdTexts`. Keep the public status and a non-null display name. Empty array returns `[]`.
- Neither: unchanged.

`getManySubscribed` does not gain these arguments.

`StatsPopularityAccountService.getMany` is the Top column path for `profileType: 'global'`. Add an optional `titleTerm` argument. When it is set, set `account.account_profile.display_name` to `titleContains(titleTerm)` inside the existing `account` object. `mergeWhere` replaces a whole `account` key, so do not pass the title as `config.where.account`. Keep the public status and `MoreThan(0)` on the range column. Do not change the `subscribed` profile type branch. The engine path does not call this service.

## Controller

`getManyPublicRecent` uses `pageQuerySchema`. `getManyPublicTop` uses its own schema. Spread `directoryFilterTermSchema` into those two only. Do not spread it into subscribed account handlers.

`term = readDirectoryFilterTerm`. `skipEngine` is false. Index `DIRECTORY_FILTER_INDEX.accounts`. `filter` is `[]`. `limit` and `offset` from `getPaginationParams`, not `pageLookaheadTake`.

- `list`: today's handler, including `resolvePageLookahead` and `removePrivateInformation`.
- `column`: that handler plus `titleTerm`. Recent calls `getManyPublic`. Top calls `StatsPopularityAccountService.getMany` with the term and still maps to the account and strips private fields.
- `hits`: `getManyPublic` with `idTexts` and the relations that handler already uses (`accountPublicRelations` for recent; the account relation the top handler already maps). Run `removePrivateInformation` on each row. `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`.

## Requests

`QueryParamsGetManyProfiles` gains `q?: string`. `reqAccountGetMany` copies `q` only when `type === 'global'`, into `reqAccountGetManyPublicRecent` and `reqAccountGetManyPublicTop`.

Those two functions today take `QueryParamsPage` and `QueryParamsAccountGlobalTop`. Add `q?: string` on the recent parameter type (`QueryParamsPage & { q?: string }` at that function, not on `QueryParamsPage` itself) and on `QueryParamsAccountGlobalTop`. Omit `q` on every subscribed function.

## OpenAPI

Do not rewrite `apps/api/openapi.yml`. Add `$ref: "#/components/parameters/DirectoryFilterQuery"` on:

- `apiGetAccountRecent`
- `apiGetAccountTop`

Do not add it to `apiGetAccountSubscribedRecent`, `apiGetAccountSubscribedTop`, or `apiGetAccountSubscribedAz`.

The account recent description in that file says the route is authenticated. The handler is the public profile list. Do not change `security` in this plan.

## Do not

- Do not match `account_credentials.username`, email, or bio.
- Do not return a profile whose display name is null.
- Do not create an index on `account_profile.display_name`.
- Do not edit `AccountProfileService` except to leave its note in place.
