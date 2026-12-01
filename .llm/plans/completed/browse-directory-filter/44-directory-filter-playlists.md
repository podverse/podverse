**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R7, R8

## Runs after

32, 40

## Files

packages/orm/src/services/playlist/playlist.ts
packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts
apps/api/src/controllers/playlist/playlist.ts
apps/api/src/lib/validation/querySchemas.ts
packages/helpers-requests/src/api/playlist/playlist.ts
apps/api/openapi.yml
apps/api/src/test/directory-filter-playlist-query.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-playlist-query.integration.test.ts`. Same public-playlist insert shape as `apps/api/src/test/removed-content.integration.test.ts` (`sharable_status_id` Public, a title, `medium_id`). Use an `example.com` owner only if the insert requires an account. No Meilisearch.

- `GET /playlist/public/recent?medium=all&page=1&q=` returns a public playlist whose title contains the term, case-insensitively. An unlisted playlist with that title is absent. `%` and `_` match literally.
- The same route with `medium=music` returns a Music playlist and does not return an AV playlist when the titles differ.
- `GET /playlist/public/recent?medium=all&page=1&tag=sometag&q=` stays on the column path: a public playlist must have both the tag and the title. Do not assert an engine call.
- `GET /playlist/tag?q=` still returns tag suggestions. It does not return playlists.
- `getManyPublicForList` with `idTexts` returns that order and drops a private playlist.

No Playwright spec. No Maestro flow.

## Release scratchpad

## Directory filter on playlists

- Surfaces: api
- Change: `GET /playlist/public/recent` and `GET /playlist/public/top` accept `q` and match `playlist.title`, beside the medium and tag those routes already take. A non-empty tag stays on the database match. With no tag, the directory filter engine is used when it is on. `GET /playlist/tag` stays tag suggestion. No new index on `title`.
- Who notices: API clients of the two public playlist lists. Private playlist lists stay as they are.
- Operator steps: none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Browse playlists are the public list (`type: 'public'`), with the medium and optional tag that page already sends. Follow plan 40's locked behavior. A non-empty tag sets `skipEngine` true. Do not put the tag, or the title term, into an engine filter clause.

`packages/orm` must not import the engine package. Do not edit the query module or `directoryFilterTerm.ts`.

## Hooks

Plan 32 adds notes in `PlaylistService.create`, `update`, and `delete`. Do not edit those methods. Do not remove a `noteDirectoryFilter` or `flushDirectoryFilterPending` call. `updateLastUpdatedAndItemCount` stays without a note. This plan edits `getManyPublicForList` only in `playlist.ts`.

## List SQL

`getManyPublicForList` gains optional `titleTerm?: string` and `idTexts?: string[]`.

- `titleTerm` only: on the no-tag `find`, set `title: titleContains(titleTerm)` beside Public and the medium. On `loadPublicListForTag`, `andWhere('playlist.title ILIKE :directoryFilterTerm ESCAPE \'\\''` with `directoryFilterTerm` bound to `containsLikePattern(titleTerm)`. Keep the tag join, the page order, `skip`, and `take`.
- `idTexts`: no-tag and tag branches both restrict to those `id_text` values, drop `skip` and `take`, and return `orderByIdTexts`. Keep Public. The engine path does not pass a tag; still keep the Public predicate. Empty array returns `[]`.
- Neither: unchanged.

`StatsPopularityPlaylistService.getManyPublic` is the Top column path. Add optional `titleTerm`.

- No tag: `playlist.title` is `titleContains(titleTerm)` inside the existing `playlist` object, beside Public and medium. Do not replace that object.
- Tag: `andWhere` the same bound `ILIKE` on `loadPublicByTag`. Keep the tag join and the count predicate.

The engine path does not call this service.

## Controller

Spread `directoryFilterTermSchema` into `playlistPublicRecentQuerySchema` and `playlistPublicTopQuerySchema` in `querySchemas.ts`. Do not add it to `playlistTagSearchQuerySchema` or to private-list schemas.

`getManyPublicRecent` and `getManyPublicTop`:

- `term = readDirectoryFilterTerm`.
- `skipEngine` is true when `publicListTagArgument(tag)` is not null. Otherwise false.
- Index `DIRECTORY_FILTER_INDEX.playlists`. Filter is `mediumIdClauses` of a one-element array when `getQueueMediumIdFromType(medium)` returns an id, and `[]` when it returns null (`all`). `av` is AV (20). `music` is Music (3). Do not use `getMediumIdArrayFromType` here.
- `limit` and `offset` from `getPaginationParams`, not `pageLookaheadTake`.
- `list`: today's handler.
- `column`: that handler plus `titleTerm` on `getManyPublicForList` (recent) or `getManyPublic` (top). Keep the tag argument.
- `hits`: `getManyPublicForList` with `idTexts`, the same medium, and a null tag. `meta.count` is `estimatedTotal`. Do not call `resolvePageLookahead`.

`searchPlaylistTags` is unchanged.

## Requests

`reqPlaylistGetMany` copies `q` into the public recent and public top calls only. Omit it on private and private-followed branches. `QueryParamsPlaylists` already has `q?`. Public recent extends `QueryParamsGlobalRecent`, which already has `q?`.

## OpenAPI

Do not rewrite `apps/api/openapi.yml`. Add `$ref: "#/components/parameters/DirectoryFilterQuery"` on:

- `apiGetPlaylistPublicRecent`
- `apiGetPlaylistPublicTop`

Do not add it to the tag-suggestion operation or to private playlist operations. The tag query parameter stays.

## Do not

- Do not index an Unlisted playlist, and do not return one from this filter.
- Do not send the directory term to `GET /playlist/tag`.
- Do not create an index on `playlist.title`.
