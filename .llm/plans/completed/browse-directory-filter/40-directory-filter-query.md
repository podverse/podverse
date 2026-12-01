**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R20, R30

## Runs after

10, 21, 30

## Files

apps/api/src/lib/directoryFilter/query.ts
apps/api/src/lib/directoryFilter/query.test.ts
apps/api/src/lib/validation/querySchemas.ts
apps/api/src/controllers/person.ts
apps/api/openapi.yml
packages/orm/src/lib/directoryFilterTerm.ts
packages/orm/src/lib/directoryFilterTerm.test.ts
packages/orm/src/services/person/person.ts
apps/api/src/test/person-directory.integration.test.ts
packages/helpers-requests/src/api/queryParams.ts

## Tests

- `packages/orm/src/lib/directoryFilterTerm.test.ts` — `escapeLikePattern` turns `\`, `%`, and `_` into the escaped forms `person.ts` uses today. `containsLikePattern` wraps that in `%`. `orderByIdTexts` returns rows in the given id order and drops a row whose id is absent.
- `apps/api/src/lib/directoryFilter/query.test.ts` — pass a stub `DirectoryFilterEngine`. Do not start the API, Postgres, or Meilisearch. Cases are listed under Resolver tests.
- `apps/api/src/test/person-directory.integration.test.ts` — keep the existing case (a person with no public credit stays out of `q` results). Add the two cases under Person tests. The test env leaves the engine trio empty, so HTTP covers the column path.

No Playwright spec. No Maestro flow. No live Meilisearch.

## Release scratchpad

## Directory filter on people

- Surfaces: api
- Change: `GET /person` still takes `q`. With the directory filter engine off, the match stays the stored name key, case-insensitive, with no new index. With the engine on, the term is matched against the displayed name and the public list reloads those people in that order. A blank term still lists the directory.
- Who notices: API clients of `GET /person`. The browse field starts sending `q` for the other chips in later plans.
- Operator steps: none. Leave the engine trio empty to keep the name-key match.

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

The directory-filter query switch, and the people list as its first caller. Podcasts, episodes, clips, playlists, and users are later plans. They call this module. They do not edit it.

`packages/orm` must not import `@podverse/directory-filter-engine`. The engine call lives in `apps/api`. ORM list methods only see a term or a list of ids.

The filter reads Podverse directory rows only. It does not call Podcast Index, Add by RSS, Home, or Subscribed. Do not change `GET /channel/search/title` or `GET /playlist/tag`.

## Locked behavior

Later plans transcribe this. Do not reopen it.

- Read `q` with `browseDirectoryFilterTerm` from `@podverse/helpers` after Joi. Joi is `Joi.string().allow('').max(2000)`. Over 2000 characters is 400. The helper trims and keeps at most 200 characters. A blank result is no term. Do not reject a character below U+0020 at Joi. Do not log the term, the pattern, or the hits.
- No term: do not call `search`. The existing list, sort, and page count stay.
- A category list route ignores `q`. It does not call `search`, and it does not run the column match for that term. The existing category list, sort, and page count stay. Do not store category ids. Do not put a category id in an engine filter. A selected category is not a reason for `skipEngine`. Global lists still read `q`.
- `skipEngine` with a term is the non-empty playlist tag path only (D31). Do not call `search`. Use the column match. Title and tag are both database predicates. A tag name is not an engine filter, and the term must not be copied into a filter clause.
- `engine.enabled === false`, or any search status other than `ok`, uses the column match. That includes `unavailable`, `rejected`, and `timeout`. A page whose `offset + limit` is above 1000 is `rejected` by the client and uses the column match. Do not pre-empt that with a second rule.
- `ok`: keep `hits[].id` in order. Load those rows from Postgres with the list that already applies visibility. Do not pass `sort`. Do not re-sort by a live popularity count. Exactness, then the indexed `popularity`, is the order the index was given. Typo tolerance stays at the engine default. Do not send typo settings.
- The search body is `query` (the term), `limit` (the page size, not `pageLookaheadTake`), `offset` (`(page - 1) * limit`), and `filter` only when the clause list is non-empty. `attributesToRetrieve` stays the client's `['id']`.
- Engine page: do not call `resolvePageLookahead`. `meta.count` is `estimatedTotal`. `meta.limit` stays the page size. Rows Postgres drops are omitted. Do not run a second search to fill the page. A short page is the result.
- Column match: one case-insensitive substring of that one column. Bind the pattern. Escape `\`, `%`, and `_` the way `escapeLike` in `person.ts` does today, and set `ESCAPE '\'`. Do not concatenate the term into SQL. Do not add an index on a title or name column. Keep the list's existing order and its existing page probe. Do not add a prefix `ORDER BY` on lists that do not already have one. Do not add a popularity expression. People keep the prefix rank they already have.
- People column path stays `personNameKey` on the trimmed term, then `LIKE` on `person.name_key`. A term that `personNameKey` turns into null returns no rows when the engine was not used. The engine path searches the trimmed term, which is the displayed name, even when `personNameKey` would be null.
- Keep every `noteDirectoryFilter` and `flushDirectoryFilterPending` call. This plan does not edit a file that has those calls. `person.ts` has none. Do not add any.

## API module

`apps/api/src/lib/directoryFilter/query.ts`. Named exports. `import type` on its own line. No `any`. No type assertions.

```typescript
export const DIRECTORY_FILTER_INDEX = {
  channels: 'directory-channels',
  items: 'directory-items',
  clips: 'directory-clips',
  playlists: 'directory-playlists',
  accounts: 'directory-accounts',
  people: 'directory-people',
} as const
```

`as const` is a const assertion.

`readDirectoryFilterTerm(value: unknown): string | null` — a string goes through `browseDirectoryFilterTerm`. Anything else is null.

`mediumIdClauses(mediumIds: number[] | null): DirectoryFilterClause[]` — null or empty returns `[]`. One id returns `[{ attribute: 'mediumId', op: 'eq', value }]`. More than one returns `[{ attribute: 'mediumId', op: 'in', value: mediumIds }]`. Callers pass ids from `getMediumIdArrayFromType` or a one-element array from `getQueueMediumIdFromType`. Never from the raw query string.

`liveClause(live: boolean): DirectoryFilterClause` — `{ attribute: 'live', op: 'eq', value: live }`.

Do not add a category clause. A category id is not stored and is not an engine filter attribute.

`resolveDirectoryFilter(engine: DirectoryFilterEngine, args: { term: string | null; skipEngine: boolean; indexUid: string; filter: DirectoryFilterClause[]; limit: number; offset: number }): Promise<DirectoryFilterResolution>`

```typescript
export type DirectoryFilterResolution =
  | { mode: 'list' }
  | { mode: 'column'; term: string }
  | { mode: 'hits'; ids: string[]; estimatedTotal: number }
```

- `term === null` → `{ mode: 'list' }`. Do not call `search`.
- `skipEngine` → `{ mode: 'column', term }`. Do not call `search`. A caller sets `skipEngine` only when a playlist tag is non-empty (D31). A category list route does not pass a term and does not set `skipEngine`.
- Otherwise call `engine.search` with the body above. Status other than `ok` → column. `ok` → hits after `acceptedHitIds`.
- `acceptedHitIds` keeps a string id of length 1 through 512 with no character below U+0020, at most 100, in order. Drop the rest. Do not put an id into a filter clause.

The controller passes `getDirectoryFilterEngine()`. This module does not call `getDirectoryFilterEngine` itself, so the unit test can pass a stub.

## ORM helpers

`packages/orm/src/lib/directoryFilterTerm.ts`. Do not export these from a new barrel file. Services import the module path.

- `escapeLikePattern(value: string): string` — same replacements as `escapeLike` in `person.ts` (`\`, then `%`, then `_`).
- `containsLikePattern(value: string): string` — `'%' + escapeLikePattern(value) + '%'`.
- `prefixLikePattern(value: string): string` — `escapeLikePattern(value) + '%'`. People keep using this for the prefix rank.
- `titleContains(term: string)` — TypeORM `Raw((alias) => `${alias} ILIKE :directoryFilterTerm ESCAPE '\\'`, { directoryFilterTerm: containsLikePattern(term) })`. The alias is the column TypeORM supplies. The term is a bound parameter.
- `orderByIdTexts(rows, idTexts, idOf)` — walk `idTexts`, emit the first row for each id, drop ids with no row.

`PersonService.list` replaces its local `escapeLike` with `escapeLikePattern` and `prefixLikePattern`. The SQL text stays `LIKE ... ESCAPE '\'`.

Add an optional `idTexts?: string[]` on `list`. When it is set:

- Do not apply `personNameKey` or the prefix rank. Do not return early because the name key is null.
- An empty array returns `{ people: [], count: 0 }`.
- `PUBLIC_PERSON` stays, and `id_text` is a bound `= ANY($n::text[])` of at most 100 accepted ids (same length and control-character rule as `acceptedHitIds`).
- Order by that id list, not by recent or top. Still compute `is_followed` the same way.
- Do not apply `LIMIT`/`OFFSET`. The ids are already one page.

When `idTexts` is omitted, the method is the list that ships today, including the prefix rank and the recent or top order.

## People controller

In `listQuerySchema`, set `q` to `Joi.string().allow('').max(2000).default('')`.

After `readList`:

- `term = readDirectoryFilterTerm(query.q)`.
- `resolution = await resolveDirectoryFilter(getDirectoryFilterEngine(), { term, skipEngine: false, indexUid: DIRECTORY_FILTER_INDEX.people, filter: [], limit: query.limit, offset: (query.page - 1) * query.limit })`.
- `list` → `people.list` with `query: ''`.
- `column` → `people.list` with `query: term`.
- `hits` → `people.list` with `query: ''` and `idTexts: ids`. `meta.count` is `estimatedTotal`, not the service count. `meta.limit` and `meta.page` stay the request values.

Do not call `search` when the term is null. People have no category.

## Request types

In `packages/helpers-requests/src/api/queryParams.ts`, add optional `q?: string` to `QueryParamsGetMany`, `QueryParamsGetManyPartial`, `QueryParamsGlobalRecent`, `QueryParamsGlobalTop`, and `QueryParamsPlaylists`. Do not add it to `QueryParamsCategoryRecent`, `QueryParamsCategoryTop`, `QueryParamsPage`, or any subscribed type. A category list route ignores `q`. Do not thread `q` through request functions in this plan. Later plans thread `q` on global lists and leave it off category handlers.

`apps/api/src/lib/validation/index.ts` already re-exports `querySchemas.ts`. Do not edit that barrel.

Export `directoryFilterTermSchema` from `querySchemas.ts`:

```typescript
export const directoryFilterTermSchema = {
  q: Joi.string().allow('').max(2000).optional(),
}
```

Do not spread it into `mediumPageQuerySchema`. Subscribed routes share that object. Joi `stripUnknown` drops `q` until a directory handler spreads this schema itself. A category list handler does not spread `directoryFilterTermSchema`. Joi keeps stripping `q` on that route. A global directory list handler spreads it.

## OpenAPI

`apps/api/openapi.yml` is large. Do not rewrite it.

Under `components.parameters`, immediately after `PageQueryRequired`, add `DirectoryFilterQuery`: `in: query`, `name: q`, `required: false`, `schema.type: string`, `maxLength: 2000`, description: "Directory filter term. Blank lists the directory. At most 200 characters are used."

On `GET /person` (`operationId: apiGetPerson`), the `q` parameter already exists. Set `maxLength: 2000` on that schema. Replace the description sentence that says a name query is matched on the indexed name key with: "A directory term matches the person name. With the directory filter engine off, the match is the stored name key. With the engine on, the match is the displayed name, and the public list reloads those people."

Do not add `DirectoryFilterQuery` to any other operation in this plan.

## Resolver tests

Stub `search` and `enabled`.

- Null term does not call `search` and returns `list`.
- `skipEngine: true` with a term does not call `search` and returns `column`. Callers set that flag only for a non-empty playlist tag.
- `enabled: false` does not call `search` and returns `column`.
- Status `unavailable`, `rejected`, and `timeout` each return `column`.
- Status `ok` returns ids in hit order and `estimatedTotal`. A hit id with a newline, an empty id, and an id longer than 512 are dropped. The 101st id is dropped.
- The search argument `query` is the term. `filter` is the clause list. `sort` is absent. A clause list that is empty is sent as no `filter` property. The term is not a property of any clause.
- `mediumIdClauses(null)` is `[]`. One id is `eq`. Two ids are `in`. `liveClause(false)` is `{ attribute: 'live', op: 'eq', value: false }`.

## Person tests

- HTTP: a public person whose display name contains `%` and `_` is returned for that exact `q`, and a second public person whose name would match only if `%` were a wildcard is absent. Use `example.com` nowhere; these rows are people, not accounts. Ids stay within 7–15 characters.
- Service: `list({ idTexts: [second, first] })` returns that order. An id with `item_appearance_count` and `channel_cast_count` at 0 is absent. A term is not required for this call.

## Do not

- Do not edit workers, the indexer, the engine package, infra, catalogs, web, mobile, or `packages/helpers/src/lib/browseDirectoryFilter.ts`.
- Do not add a route.
- Do not match username, email, or bio.
- Do not create an index.
- Do not store category ids. Do not put a category id in an engine filter. Do not column-match a term on a category list route.
