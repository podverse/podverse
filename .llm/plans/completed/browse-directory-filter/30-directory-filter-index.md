**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R16, R17, R24, R25, R30

## Runs after

10, 21

## Files

packages/directory-filter-index/package.json
packages/directory-filter-index/tsconfig.json
packages/directory-filter-index/vitest.config.ts
packages/directory-filter-index/src/index.ts
packages/directory-filter-index/src/types.ts
packages/directory-filter-index/src/inclusion.ts
packages/directory-filter-index/src/inclusion.test.ts
packages/directory-filter-index/src/settings.ts
packages/directory-filter-index/src/load.ts
packages/directory-filter-index/src/apply.ts
packages/directory-filter-index/src/apply.test.ts
packages/directory-filter-index/src/register.ts
packages/orm/src/services/directoryFilter/directoryFilterIndexNote.ts
packages/orm/src/services/directoryFilter/directoryFilterIndexNote.test.ts
packages/orm/src/index.ts
package.json
package-lock.json
apps/api/package.json
apps/api/tsconfig.json
apps/api/Dockerfile
apps/api/src/index.ts
apps/workers/package.json
apps/workers/tsconfig.json
apps/workers/Dockerfile
apps/workers/src/index.ts
apps/workers/src/commands/index.ts
apps/workers/src/commands/directoryFilter/reconcile.ts
apps/workers/src/commands/directoryFilter/reconcile.test.ts
apps/workers/src/commands/orm/scheduledJob/runDue.ts
apps/workers/src/commands/orm/scheduledJob/runDue.test.ts
apps/workers/src/lib/startup/categoriesForCommand.ts
apps/workers/src/lib/startup/categoriesForCommand.test.ts
packages/worker-commands/src/registry.ts
.llm/context/architecture.md
docs/development/AGENTS-REFERENCE.md
docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md

## Tests

- `packages/directory-filter-index/src/inclusion.test.ts` — each predicate below. Empty and whitespace titles are out. Unlisted and private playlists are out. A person with both counts at 0 is out. A person with a count above 0 and a display name is in. An account with a null or blank display name is out. An item is `live` only when a live-item row is present. Popularity falls back to 0.
- `packages/directory-filter-index/src/apply.test.ts` — mock the engine. Notes are grouped by index and sent in batches of 100. Upsert stops at `accepted` and does not call `waitForTask`. A delete whose note has `wait: true` calls `waitForTask` with 10000. A delete whose note has `wait: false` does not. `unavailable` and `timeout` surface as retry. `rejected` surfaces as drop. Settings are sent once per process until `resetDirectoryFilterIndexForTests`.
- `packages/orm/src/services/directoryFilter/directoryFilterIndexNote.test.ts` — mock `ScheduledJobService`. A disabled bridge drops the pending map and writes no job. A missing bridge, on flush, upserts one `scheduled_job` per note. An enabled bridge that returns ok writes no job. An enabled bridge that returns retry upserts the job and does not throw. A second note for the same kind and id replaces the first.
- `apps/workers/src/commands/directoryFilter/reconcile.test.ts` — `initDirectoryFilterEngine` with the disabled config from plan 21, then the command logs that the engine is off and does not query. `resetDirectoryFilterEngineForTests` in `afterEach`. No live Meilisearch.
- `apps/workers/src/commands/orm/scheduledJob/runDue.test.ts` — one `directory-filter-sync` job whose apply returns ok is completed. `unavailable` is thrown so the existing backoff requeues it. A payload with an unknown kind is `markFailed` and is not requeued. Follow the existing handler cases in that file.
- `apps/workers/src/lib/startup/categoriesForCommand.test.ts` — `directoryFilterReconcile` maps to Base and ORM, same shape as the `archiveAll` case.

No API route, OpenAPI edit, Playwright spec, or Maestro flow. No test boots Meilisearch. Plans 31–34 own the Postgres checks of the loaders.

## Release scratchpad

## Directory filter index

- Surfaces: api, workers
- Change: When the directory filter engine is on, Browse rows are copied into six Meilisearch indexes (channels, items, clips, playlists, accounts, people). A write that removes a row from the public directory deletes that document before the save returns, waiting up to 10 seconds for the engine task. Title and name edits are queued on the engine and are not waited on. If that call fails, a `scheduled_job` row retries it on the existing five-minute runner. The engine stays off until `DIRECTORY_FILTER_ENGINE` is set, and then an operator runs `directoryFilterReconcile` once to fill the indexes. The livestream time window stays in Postgres. A category request ignores `q`, and category ids stay off the document.
- Who notices: operators turning the engine on. Listeners see the same lists until the query plans use the index.
- Operator steps: after the engine trio is set and the process is up, Root tab: `npm run directory_filter_reconcile -w apps/workers`. A trial pass adds `-dry-run`. Leave the trio empty to keep the column match and skip this command.

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

The directory index: which rows are documents, which index they live in, how a write reaches Meilisearch, and how a missed write is retried. It does not add the save hooks (plans 31–34), list SQL, a query, or a screen.

Meilisearch does not tail Postgres. The reliable pattern for this repo is the one plan 21 already locked: the app sends document adds, updates, and deletes; a failed send does not fail the product save; `accepted` means the engine queued a task; `waitForTask` is capped at 10 seconds. This plan uses that client. It does not add a table, an env key, a CronJob, or a second engine.

Community Edition is enough. Indexes, filterable attributes, typo tolerance, and custom ranking are in the edition plan 21 pinned (`getmeili/meilisearch:v1.58.0`). Do not plan sharding or any other Enterprise-only feature.

## Package

`@podverse/directory-filter-index` is tier 5. It depends on `@podverse/orm` and `@podverse/directory-filter-engine`. It does not depend on parser, mq, helpers-requests, or the `meilisearch` npm package.

Copy scripts, `"type": "module"`, `version` `5.6.0`, `license` `AGPL-3.0`, `publishConfig.access` `public`, and vitest from `packages/external-services-podcast-index/package.json`. `tsconfig.json` matches that package (composite, NodeNext, tests excluded). `vitest.config.ts` matches `packages/external-services-object-storage/vitest.config.ts`.

Named exports only. Relative imports use `.js`. `import type` is its own line. No `any`. No type assertions. A count that arrives as a digit string is narrowed with a guard and otherwise becomes 0.

Public surface from `src/index.ts`: the note types re-exported from orm are not re-exported here. Export `registerDirectoryFilterIndexBridge`, `applyDirectoryFilterNotes`, `resetDirectoryFilterIndexForTests`, and the loader used by later tests (`loadDirectoryFilterSync`).

`packages/orm` stays tier 3 and must not import this package or `@podverse/directory-filter-engine`. The bridge type lives in orm. This package registers the implementation.

### Build wiring

These files are also edited by plan 21. Add only the lines below. Do not change the engine trio, the engine package, startup validation, or the engine COPY lines.

- Root `package.json` `build:packages` and `build:packages:prod`: insert `packages/directory-filter-index` immediately after `packages/orm`. The engine package is earlier in that list and does not depend on orm. This package depends on both, so it stays after orm.
- Root `watch:packages`: insert a watch entry immediately after the orm entry (`sleep 8 && npm run build:watch -w packages/orm`). Use `sleep 8.5 && npm run build:watch -w packages/directory-filter-index`. Add a name `df-idx` in the `-n` list and one color in the `-c` list at that same position.
- `apps/api/package.json` and `apps/workers/package.json`: `"@podverse/directory-filter-index": "*"` immediately after `@podverse/directory-filter-engine`.
- `apps/api/package.json` `dev:watch` and `dev:inspect:watch`: add `--watch ../../packages/directory-filter-index/dist` immediately after the engine dist watch plan 21 adds.
- `apps/api/tsconfig.json` and `apps/workers/tsconfig.json`: project reference `{ "path": "../../packages/directory-filter-index" }` immediately after the engine reference. `apps/api/tsconfig.prod.json` extends the app tsconfig and needs no extra reference.
- `apps/api/Dockerfile` and `apps/workers/Dockerfile`: immediately after the engine dist COPY plan 21 adds:

```dockerfile
COPY --from=builder /opt/packages/directory-filter-index/package.json ./packages/directory-filter-index/
COPY --from=builder /opt/packages/directory-filter-index/dist/ ./packages/directory-filter-index/dist/
```

Do not add those lines to `apps/management-api/Dockerfile`. Do not add the dependency to management-api. Plan 21 does not mount the engine secret there.

- `.llm/context/architecture.md` tier 5 row: add `directory-filter-index` next to `parser`.
- `docs/development/AGENTS-REFERENCE.md` and `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`: name it in the build-order sentence as the package after orm that depends on orm and directory-filter-engine.

Then, from the repo root, `make sync_lockfile` and `./scripts/development/update-lockfile-linux.sh`. Leave `package-lock.json` in the working tree. Do not commit.

## Indexes

One document per directory row. Chips that share a table share an index. Area D filters with the engine client's clause list. Do not build a filter string in this package.

| Index uid | Row | Document id | Searchable text | Filterable |
| --- | --- | --- | --- | --- |
| directory-channels | channel | channel.id_text | channel.title | mediumId |
| directory-items | item | item.id_text | item.title | mediumId, live |
| directory-clips | clip | clip.id_text | clip.title | mediumId |
| directory-playlists | playlist | playlist.id_text | playlist.title | mediumId |
| directory-accounts | account | account.id_text | account_profile.display_name | (none) |
| directory-people | person | person.id_text | person.display_name | (none) |

`mediumId` is the integer `medium_id` on that row (`channel.medium_id` or `playlist.medium_id`). Omit the key when the column is null. `live` is true only when a `live_item` row exists for the item. Always send `popularity` as a number.

Settings for every index, passed through `updateSettings` with plan 21's ranking shape:

```typescript
{
  searchableAttributes: ['text'],
  filterableAttributes, // the column above, or []
  sortableAttributes: ['popularity'],
  rankingRules: [
    'words',
    'typo',
    'proximity',
    'attribute',
    'exactness',
    { attribute: 'popularity', direction: 'desc' },
    'sort',
  ],
}
```

Do not send typo settings, synonyms, embedders, or `wordPosition`. Exactness stays ahead of popularity. Typo tolerance stays at the engine default, which is the fuzzy match.

Call `ensureIndex` and `updateSettings` once per process per uid, and `waitForTask` on those tasks (cap 10000) before the first documents. `resetDirectoryFilterIndexForTests` clears that memory. Reconcile does not use the cache: it sends settings again at the start of the run and waits once.

Document `text` longer than 10000 characters is stored as the first 10000. Titles fit in `varchar_normal` (255). Do not put `name_key`, username, email, bio, or any other column into the document.

## Who is in the index

These predicates match the directory lists that already ship. They do not add a lifecycle check on top of `feed_policy.public_visible`. Lifecycle and takedown clear that flag through `FeedPolicyService.recomputePolicy` (`computeEffectivePolicyFromConditionKeys` and `applyLifecycleConstraintsToComputedPolicy`). A missing `feed_policy` row does not match the channel, item, or clip lists (those queries require `public_visible = true`).

A row is indexed only when every line holds. Otherwise the document is deleted.

Channels (podcasts, artists, albums):

- `channel_about` row exists
- `feed_policy.public_visible` is true
- `btrim(channel.title)` is not empty
- `mediumId` is `channel.medium_id`
- popularity is `stats_popularity_channel.all_time_count`, else 0

Items (episodes, tracks, livestreams):

- `item.item_flag_status_id` is `ItemFlagStatusStatusEnum.Active` (1)
- parent channel has `channel_about` and `feed_policy.public_visible` true
- `btrim(item.title)` is not empty
- `live` is true when a `live_item` row exists, otherwise false
- `mediumId` is the parent `channel.medium_id`. `item.channel_id` is an integer column (the entity types it as a string; the SQL uses the integer)
- popularity is `stats_popularity_item.all_time_count`, else 0

Clips:

- `sharable_status_id` is `SharableStatusEnum.Public` (1). Unlisted and private are out
- the item row exists and its channel's `feed_policy.public_visible` is true
- `btrim(clip.title)` is not empty
- no `channel_about` requirement (clip `getManyPublic` does not have one)
- `mediumId` is the parent `channel.medium_id`
- popularity is `stats_popularity_clip.all_time_count`, else 0

Playlists:

- `sharable_status_id` is Public. Unlisted is reachable by a direct link (`getOnePublic` uses "not private") and is not on the browse list (`getManyPublicForList` requires Public). Unlisted is not indexed
- `btrim(playlist.title)` is not empty
- `mediumId` is `playlist.medium_id` when that column is not null, and omitted when it is
- popularity is `stats_popularity_playlist.all_time_count`, else 0

Accounts (the users chip):

- `sharable_status_id` is Public (`getSharableStatusIdsForProfileType('global')`)
- `account_profile.display_name` is not null and `btrim` is not empty
- text is that display name. Do not store username, email, or bio. Do not store the UI word Anonymous
- popularity is `stats_popularity_account.all_time_count`, else 0

People:

- `item_appearance_count > 0 OR channel_cast_count > 0` (the `PUBLIC_PERSON` filter in `PersonService.list`)
- `btrim(display_name)` is not empty
- text is `display_name`. The no-engine list still uses `person.name_key`. Do not put `name_key` in the document
- popularity is `stats_popularity_person.all_time_count`, else 0
- the count columns already apply `PUBLIC_CHANNEL` inside `personCreditSync`. Do not add a second policy predicate here

`stats_channel_hidden` is one listener hiding a show from their own Browse. It is not a directory flag. Do not read it and do not delete a shared document because of it. Do not read `stats_listener` or the listener-account map.

Popularity is the stored `all_time_count` at the time the document is written. Do not edit the stats services or hook the popularity refresh. A later reconcile copies the new counts. Area D does not re-sort engine hits by a live SQL count.

## Contract for area D

Search the index for that chip. Hits are ids only. Load the rows from Postgres with the list that already runs for the chip, and keep that list's visibility. Do not render document fields.

| Chip | Index | Engine filter |
| --- | --- | --- |
| podcasts | directory-channels | `mediumId IN` the ids from `getMediumIdArrayFromType('av')` (Podcast 2, Video 4) |
| artists | directory-channels | `mediumId =` PublisherMusic (22), from `getMediumIdArrayFromType('publisher-music')` |
| albums | directory-channels | `mediumId =` Music (3), from `getMediumIdArrayFromType('music')` |
| episodes | directory-items | `mediumId IN` the `av` ids, and `live = false` |
| tracks | directory-items | `mediumId =` Music (3), and `live = false` |
| livestreams | directory-items | `live = true`, no medium filter (`listMedium` is `all`) |
| clips | directory-clips | `mediumId IN` the `av` ids |
| playlists | directory-playlists | `mediumId =` the id from `getQueueMediumIdFromType` when the page sent `av` (AV 20) or `music` (Music 3). No medium filter when that returns null |
| users | directory-accounts | no attribute filter |
| people | directory-people | no attribute filter |

Use `getMediumIdArrayFromType` and `getQueueMediumIdFromType`. Do not widen albums or tracks to MusicL, and do not add PodcastL to `av`.

Do not pass `sort`. The ranking rules are the order. Keep that hit order when loading Postgres rows.

Category is not a search feature. The app does not display the search input when a category is selected, and it does not use the search input then. A category request ignores `q` and does not query the engine. Category ids stay off the document. The field hides while the category list is open and while a category is chosen.

For livestreams, after the id load, keep `ItemService.getManyUpcomingLiveItems` as the row set (live now, and pending inside its window). The index does not store start or end. An id outside that window is dropped. Episodes stay `live = false`, so a row with a `live_item` is not an episode even after it has ended.

Any search status other than `ok`, and `enabled === false`, uses the column match from plan 10. An empty term does not call search.

## Reads

Apply-time reads use `AppDataSourceReadWrite` so they see the save that just committed. Reconcile uses `AppDataSourceRead`. Parameterized SQL only. `kind` is the allowlist below, never a string pasted into SQL.

`loadDirectoryFilterSync(notes)` returns, per note, the documents to upsert and the ids to delete. A `sync` note re-reads the row. A `delete` note deletes that document id and does not re-read (the row is already gone). Feed `sync` re-reads the channel, every item on that feed, and every clip whose item is on that feed. It does not re-read people; person notes do that. `kind: 'item'` is only `op: 'delete'`: remove that `id_text` from `directory-items`. There is no item `sync`. A feed `sync` cannot see an item that was just deleted, which is why the delete note exists.

## Bridge

`packages/orm/src/services/directoryFilter/directoryFilterIndexNote.ts`, exported from `packages/orm/src/index.ts` next to the feed policy export.

```typescript
export const DIRECTORY_FILTER_SYNC_JOB_TYPE = 'directory-filter-sync'

export type DirectoryFilterNoteKind = 'feed' | 'item' | 'clip' | 'playlist' | 'account' | 'person'

export type DirectoryFilterNote = {
  kind: DirectoryFilterNoteKind
  /** Numeric feed id or person id, or id_text for item, clip, playlist, and account. */
  id: string
  op: 'sync' | 'delete'
  /** When true, delete batches from this note wait for the engine task. Upserts never wait. */
  wait: boolean
}

export type DirectoryFilterApplyStatus = 'ok' | 'retry' | 'drop'
```

`setDirectoryFilterIndexBridge` stores `{ enabled: () => boolean, apply: (notes) => Promise<DirectoryFilterApplyStatus> }` or null. `noteDirectoryFilter` puts the note in a process-local map keyed by `kind + id`. A later note for that key replaces the earlier one. It does not write a job and does not call the engine. `flushDirectoryFilterPending`:

- No pending notes: return.
- Bridge missing: upsert one `scheduled_job` per note, then clear the map.
- `enabled()` false: clear the map. Write no job.
- `enabled()` true: call `apply`. `ok` clears the map and writes no job. `retry` upserts a job per note, then clears the map. `drop` logs and clears the map without a job.

Never throw. Log the index uid or kind, the id, and the status. Do not log titles, display names, bios, or document text.

Job type `directory-filter-sync`. Dedupe key `directory-filter:{kind}:{id}`. Payload is the note. `run_after` is now. Use `ScheduledJobService.upsertByDedupeKey`. The existing `scheduledJobsRunDue` runner (every five minutes) is the retry. Do not add a CronJob.

`registerDirectoryFilterIndexBridge(engine)` in this package calls `setDirectoryFilterIndexBridge`. `ok` is `ready`, `accepted`, or a delete that reached `ready` when `wait` was set. `retry` is `unavailable` or `timeout`, including a `waitForTask` timeout. `drop` is `rejected` or `skipped`.

Wire-up, immediately after plan 21's `initDirectoryFilterEngine` call, in `apps/api/src/index.ts` and `apps/workers/src/index.ts`:

```typescript
registerDirectoryFilterIndexBridge(getDirectoryFilterEngine())
```

Do not change the init call, the env trio, or validation. A process that never calls register (management-api) leaves the bridge null, so flush only enqueues. Feed moderation in this checkout runs in workers, which do register.

## Handler

In `jobHandlers` inside `apps/workers/src/commands/orm/scheduledJob/runDue.ts`, handle `DIRECTORY_FILTER_SYNC_JOB_TYPE`. Parse the payload with a guard. Unknown kind or a missing id returns `{ outcome: 'failed', reason }` so the job is not requeued. Call `applyDirectoryFilterNotes` with that one note. `ok` completes the job. `drop` returns `failed`. `retry` throws so the existing backoff requeues it. This handler does not flush the in-memory map.

## Reconcile command

`directoryFilterReconcile` in `apps/workers/src/commands/directoryFilter/reconcile.ts`, registered in `apps/workers/src/commands/index.ts` and `packages/worker-commands/src/registry.ts`. Add it to `BASE_ORM_COMMANDS` in `categoriesForCommand.ts`. Do not add a category and do not edit startup validation or `ENV.md`. The engine trio is already checked for every command.

npm script in `apps/workers/package.json`, next to `stats_popularity_refresh`:

```json
"directory_filter_reconcile": "node ./dist/index.js directoryFilterReconcile"
```

`-dry-run` matches `isDryRun` in `runDue.ts` (`dry-run`, `dryRun`, or `dry_run`). `-limit N` caps rows considered per index; omit it to walk the whole table.

Engine off: log `directory filter engine off` and return. Do not scan. Engine on: settings first (wait), then keyset pages of 100 by primary key. Each page splits into upserts and deletes from the predicates above, including rows that still exist but are no longer public. Chunk sends at 100. Do not wait on each upsert. Continue after a failed batch. Exit 1 at the end if any batch was not `ready` or `accepted`. Exit 0 when every batch was. Dry-run counts and does not call the engine.

A row that was hard-deleted, whose delete note was lost, is not in this walk. The delete notes in plans 31–34 cover that case. Do not add a document-list method to the engine client.

## Do not

- Do not edit list SQL, API controllers, `packages/helpers-requests`, the engine package, infra, env files, web, or mobile.
- Do not edit `PersonService.list`, `ChannelService.getMany`, `ChannelService.searchByTitle`, or the stats services.
- Do not index categories, Add by RSS private copies, or listener-specific hides.
- Do not require the engine at startup, and do not run reconcile from startup.
