# Directory filter engine client

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

https://github.com/podverse/podverse/issues/474

## Rows

R6, R11, R19, R29

## Runs after

none

## Files

packages/directory-filter-engine/package.json
packages/directory-filter-engine/tsconfig.json
packages/directory-filter-engine/vitest.config.ts
packages/directory-filter-engine/src/index.ts
packages/directory-filter-engine/src/types.ts
packages/directory-filter-engine/src/config.ts
packages/directory-filter-engine/src/config.test.ts
packages/directory-filter-engine/src/engine.ts
packages/directory-filter-engine/src/disabledEngine.ts
packages/directory-filter-engine/src/filterExpression.ts
packages/directory-filter-engine/src/filterExpression.test.ts
packages/directory-filter-engine/src/meilisearchEngine.ts
packages/directory-filter-engine/src/meilisearchEngine.test.ts
package.json
package-lock.json
apps/api/package.json
apps/api/tsconfig.json
apps/api/Dockerfile
apps/api/src/config/index.ts
apps/api/src/index.ts
apps/api/src/lib/startup/validation.ts
apps/api/src/test/podverse-test-env-startup.test.ts
apps/api/.env.example
apps/api/ENV.md
apps/workers/package.json
apps/workers/tsconfig.json
apps/workers/Dockerfile
apps/workers/src/index.ts
apps/workers/src/lib/startup/validation.ts
apps/workers/src/lib/startup/validation.test.ts
apps/workers/.env.example
apps/workers/ENV.md
infra/k8s/base/api/source/api.env
infra/k8s/base/api/deployment.yaml
infra/k8s/base/workers/source/workers.env
infra/k8s/base/workers/kustomization.yaml
infra/k8s/base/workers/directory-filter-secret.patch.yaml
infra/k8s/base/cron/kustomization.yaml
infra/k8s/base/cron/directory-filter-secret.patch.yaml
infra/k8s/base/ops/kustomization.yaml
infra/k8s/base/ops/directory-filter-secret.patch.yaml
docs/development/AGENTS-REFERENCE.md
docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md
.llm/context/architecture.md

## Tests

- `packages/directory-filter-engine/src/config.test.ts` — empty trio is off; a set API key with an empty engine and empty URL is still off; engine or URL set without the full trio fails; engine `meilisearch` with an http URL and a key of at least 16 characters passes; `Meilisearch`, a non-http URL, a URL with a user, path, query, or hash, and a key shorter than 16 characters fail.
- `packages/directory-filter-engine/src/filterExpression.test.ts` — `eq` and `in` render an AND expression; quotes and backslashes inside a string value are escaped; a query string is not inserted into the expression; an attribute outside the name pattern is rejected before a string is built.
- `packages/directory-filter-engine/src/meilisearchEngine.test.ts` — mock `fetchWithTimeout` from `@podverse/helpers-backend`. Disabled engine does not call it: search returns `unavailable`, writes return `skipped`. Enabled search POSTs `{base}/indexes/{uid}/search` with `q` in the JSON body, `attributesToRetrieve: ["id"]`, bearer auth, and `redirect: "error"`. A query that contains quotes and the word OR stays in `q` and out of `filter`. Network failure and HTTP 5xx return `unavailable`. HTTP 4xx returns `rejected`. Abort returns `timeout`. Upsert, delete, settings, and ensure-index use the paths below. Over-long query, limit above 100, and a uid with a slash return `rejected` without a call.
- `apps/api/src/test/podverse-test-env-startup.test.ts` — absent trio still passes `validateStartupRequirements`; a partial trio throws; `DIRECTORY_FILTER_ENGINE=meilisearch` with a valid URL and key passes. No new HTTP route.
- `apps/workers/src/lib/startup/validation.test.ts` — same trio rules through `getValidationResultsForCommand` for one command that already has Base (every command does). `getRequiredEnvKeysForCommand` does not include the trio when the engine and URL are empty, even if `DIRECTORY_FILTER_API_KEY` is set.
- `apps/workers/src/lib/startup/k8sEnvContract.test.ts` — leave the existing "mounts every env var" case. It must still pass with the base ConfigMap leaving the engine and URL empty. Do not add a live Meilisearch.

No OpenAPI edit. No Playwright spec. No Maestro flow. No API integration test that boots Postgres: startup validation is the API check, and the HTTP client is unit-tested with a mock.

## Release scratchpad

## Directory filter engine switch

- Surfaces: api, workers
- Change: API and workers read `DIRECTORY_FILTER_ENGINE`, `DIRECTORY_FILTER_URL`, and `DIRECTORY_FILTER_API_KEY`. All empty, or a key left over while the engine and URL are empty, keeps the directory filter on the database column match. `meilisearch` plus a URL and key selects the swappable client. A partial engine or URL refuses startup. The committed alpha ConfigMaps leave `DIRECTORY_FILTER_ENGINE` and `DIRECTORY_FILTER_URL` empty, matching base. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run. Browse results do not change in this plan.
- Who notices: operators. Listeners see the same directory lists until later plans query the engine.
- Operator steps: none beyond the secret from the engine host. Leave the three keys empty on any machine that should keep the column match, including the committed alpha overlay. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run.

## Locked names

These match plan 20. Do not rename them.

| Name | Value |
| --- | --- |
| Package | `@podverse/directory-filter-engine` |
| Engine value | `meilisearch` or empty |
| Env | `DIRECTORY_FILTER_ENGINE`, `DIRECTORY_FILTER_URL`, `DIRECTORY_FILTER_API_KEY` |
| In-cluster URL | `http://podverse-directory-filter:7700` |
| Secret | `podverse-directory-filter-opaque` key `DIRECTORY_FILTER_API_KEY` |
| Image and port | plan 20 pins `getmeili/meilisearch:v1.58.0` and port 7700 |

The in-cluster URL is the process Service address. It is not an app env value in this set.

Checked in this checkout: a repo search for `meili`, `Meili`, and `MEILI` hits only this plan set. There is no Meilisearch client and no engine dependency. Do not add the `meilisearch` npm package.

## Env contract

One reader, `readDirectoryFilterEngineConfig` / `directoryFilterEngineEnvFailures` in `packages/directory-filter-engine/src/config.ts`. API validation, workers validation, and both config callers use it. Do not reimplement the rules in the apps.

Trim every value. Whitespace-only is empty.

- Engine empty and URL empty: config is `{ enabled: false }`. A set `DIRECTORY_FILTER_API_KEY` is ignored. This is the Kubernetes case where the optional secret is mounted and the ConfigMap has not opted in.
- Engine non-empty or URL non-empty: all three are required. Engine must be the exact string `meilisearch` (not `Meilisearch`). URL must be `http:` or `https:`, with a host, no username or password, pathname `""` or `"/"`, no query, no hash. Key length at least 16 characters and no whitespace. Failure is a startup failure (`isRequired: true`, `isValid: false`) on the missing or invalid names.
- When the engine is on, the three success results use `isRequired: true` so a deployment that sets the engine is required to mount the URL and the key. When the engine and URL are empty, the single skipped result uses `isRequired: false` and category `Directory filter`, message `Skipped (directory filter engine off)`. `getRequiredEnvKeysForCommand` must not list the trio in that case.

There is no startup ping. A configured engine that is down does not stop the process. The first search returns `unavailable`, and area D uses the column match.

### App env files

In `apps/api/.env.example`, insert this section immediately after the Key-value (Valkey / Redis) section. In `apps/workers/.env.example`, insert it immediately after the KeyValDB section. Node env rules: non-empty values use double quotes; empty values have nothing after `=`.

```text
#####
##### Directory filter (optional engine)
#####
# Empty engine keeps directory filter on one database column. Set meilisearch only together with the URL and API key.
DIRECTORY_FILTER_ENGINE=
DIRECTORY_FILTER_URL=
DIRECTORY_FILTER_API_KEY=
```

`apps/api/src/lib/startup/validation.ts`: push `directoryFilterEngineEnvFailures(process.env)` immediately after the Key-Value DB block (the `KEYVALDB_CACHE_EXPIRATION` push). Map each failure and each success onto `ValidationResult` with category `Directory filter`.

`apps/workers/src/lib/startup/validation.ts`: call the same mapper at the end of `validateBase`. Every command has Base, so every command refuses a partial engine. Do not add a category and do not edit `categoriesForCommand.ts`.

`apps/api/src/config/index.ts`: add `directoryFilter: readDirectoryFilterEngineConfig(process.env)` on the config object. The reader is the same kind of env parse as `buildCatalogConfigFromEnv`. Do not use `||` or `??` to invent a host.

`apps/workers/src/config/index.ts`: do not add this to `getBaseConfig`. Workers `index.ts` calls `readDirectoryFilterEngineConfig(process.env)` after validation.

Document the trio in `apps/api/ENV.md` under Optional Variables, and in `apps/workers/ENV.md` as its own section after KeyValDB. Say that workers check it for every command, and that a key alone does not turn the engine on.

### Kubernetes env

`infra/k8s/base/api/source/api.env` and `infra/k8s/base/workers/source/workers.env`, unquoted, next to the Valkey keys. One variable per comment line:

```text
# DIRECTORY_FILTER_API_KEY: secret, set in Secret podverse-directory-filter-opaque (not in this ConfigMap)
DIRECTORY_FILTER_ENGINE=
DIRECTORY_FILTER_URL=
```

`infra/k8s/alpha/api/source/api.env` and `infra/k8s/alpha/workers/source/workers.env` are merge overlays. Omitted keys keep base values. Do not add `DIRECTORY_FILTER_ENGINE` or `DIRECTORY_FILTER_URL` to either file. Both stay empty and match base. `http://podverse-directory-filter:7700` is the Service address of the process. It is not an app env value in this set. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run.

Do not put the API key in a ConfigMap.

Mount the secret as optional so a cluster without it still boots while the engine is empty.

`infra/k8s/base/api/deployment.yaml`: on the API container `envFrom`, immediately after `podverse-keyvaldb-opaque`, add:

```yaml
- secretRef:
    name: podverse-directory-filter-opaque
    optional: true
```

Workers, cron, and ops get one JSON patch each, not a hand edit of every workload.

`infra/k8s/base/workers/directory-filter-secret.patch.yaml`:

```yaml
- op: add
  path: /spec/template/spec/containers/0/envFrom/-
  value:
    secretRef:
      name: podverse-directory-filter-opaque
      optional: true
```

Target every Deployment in `infra/k8s/base/workers/kustomization.yaml`. Each of those Deployments has one container, named `worker`, and that container already has `envFrom`. `containers/0` is that container.

`infra/k8s/base/cron/directory-filter-secret.patch.yaml` uses the CronJob path `/spec/jobTemplate/spec/template/spec/containers/0/envFrom/-` and the same secret value. Target `kind: CronJob`, `name: "^worker-"`, same style as `wait-app-migrations.patch.yaml`. Every `worker-*` CronJob in that kustomization has `envFrom` on container `worker`, which is `containers/0`. The regex skips `management-api-admin-session-purge`.

`infra/k8s/base/ops/directory-filter-secret.patch.yaml` uses the same CronJob path. Target only these names, one target entry each: `mq-rss-add-trending-podcast-index-50`, `mq-rss-add-trending-podcast-index-1000`, `mq-rss-add-catalog-allowlist`, `mq-rss-add-all`, `billing-setup`, `notifications-test-push`, `seed-embed-demo-showcase-feeds`. Each of those CronJobs runs `apps/workers/dist/index.js` in container `worker` (`containers/0`) and already has `envFrom`. Do not patch db migrate, db bootstrap, db verify, db drop, db rebootstrap, or management-superuser jobs.

Do not mount this secret on management-api or web.

## Package

`@podverse/directory-filter-engine` is tier 4. It depends on `@podverse/helpers` (logger) and `@podverse/helpers-backend` (`fetchWithTimeout`). It does not depend on `@podverse/orm`, `@podverse/helpers-requests`, or a Meilisearch SDK.

`packages/orm` is tier 3 and must not import this package. Callers are `apps/api` and `apps/workers` only. Area C and area D import `getDirectoryFilterEngine` from this package. They do not edit it.

Copy `packages/external-services-podcast-index/package.json` scripts, `"type": "module"`, `version` `5.6.0`, `license` `AGPL-3.0`, `publishConfig.access` `public`, and `vitest` `^5.1.1`. `build` is `npm run lint && tsc --build`. `tsconfig.json` matches that package (composite, NodeNext, `exclude` tests). `vitest.config.ts` matches `packages/external-services-object-storage/vitest.config.ts`.

Public `src/index.ts` uses named exports only. Export the types, `readDirectoryFilterEngineConfig`, `directoryFilterEngineEnvFailures`, `initDirectoryFilterEngine`, `getDirectoryFilterEngine`, `resetDirectoryFilterEngineForTests`, and `createDirectoryFilterEngine`. Do not export Meilisearch request JSON types or the filter-string helper.

Internal imports use `.js` specifiers. `import type` is its own line. No `any`. No `as` except a documented guard if a JSON parse has no narrower form. Prefer a guard.

### Types (`src/types.ts`)

```typescript
export type DirectoryFilterScalar = string | number | boolean

export type DirectoryFilterDocumentValue = DirectoryFilterScalar | string[] | null

export type DirectoryFilterDocument = {
  id: string
  values: Record<string, DirectoryFilterDocumentValue>
}

export type DirectoryFilterClause =
  | { attribute: string; op: 'eq'; value: DirectoryFilterScalar }
  | { attribute: string; op: 'in'; value: DirectoryFilterScalar[] }

export type DirectoryFilterSort = {
  attribute: string
  direction: 'asc' | 'desc'
}

export type DirectoryFilterRankingRule =
  | 'words'
  | 'typo'
  | 'proximity'
  | 'attribute'
  | 'exactness'
  | 'sort'
  | { attribute: string; direction: 'asc' | 'desc' }

export type DirectoryFilterIndexSettings = {
  searchableAttributes: string[]
  filterableAttributes: string[]
  sortableAttributes: string[]
  rankingRules: DirectoryFilterRankingRule[]
}

export type DirectoryFilterSearchRequest = {
  indexUid: string
  query: string
  limit: number
  offset: number
  filter?: DirectoryFilterClause[]
  sort?: DirectoryFilterSort[]
}

export type DirectoryFilterSearchResult =
  | { status: 'ok'; hits: { id: string }[]; estimatedTotal: number }
  | { status: 'unavailable' }
  | { status: 'rejected' }
  | { status: 'timeout' }

export type DirectoryFilterWriteResult =
  | { status: 'skipped' }
  | { status: 'ready' }
  | { status: 'accepted'; taskUid: number }
  | { status: 'unavailable' }
  | { status: 'rejected' }
  | { status: 'timeout' }

export type DirectoryFilterEngine = {
  readonly enabled: boolean
  search(request: DirectoryFilterSearchRequest): Promise<DirectoryFilterSearchResult>
  ensureIndex(indexUid: string): Promise<DirectoryFilterWriteResult>
  updateSettings(indexUid: string, settings: DirectoryFilterIndexSettings): Promise<DirectoryFilterWriteResult>
  upsertDocuments(indexUid: string, documents: DirectoryFilterDocument[]): Promise<DirectoryFilterWriteResult>
  deleteDocuments(indexUid: string, ids: string[]): Promise<DirectoryFilterWriteResult>
  waitForTask(taskUid: number, timeoutMs: number): Promise<DirectoryFilterWriteResult>
}
```

The driver sends `{ id, ...values }` and rejects a `values` entry whose key is `id`. Callers never pass a Meilisearch filter string.

### Bounds

Reject before HTTP (`rejected`), with no fetch:

- Index uid must match `^[a-z][a-z0-9_-]{0,62}$`.
- Attribute names (filter, sort, ranking object, and keys inside `values`) must match `^[A-Za-z][A-Za-z0-9_]{0,63}$`.
- `id` is a non-empty string, length at most 512, no character below U+0020.
- Query is trimmed. Empty query is `rejected`. Length after trim at most 200. Reject a character below U+0020. Do not clip the query.
- `limit` is an integer 1 through 100. `offset` is an integer 0 through 1000. `offset + limit` at most 1000. `PAGINATION.DEFAULT_LIMIT` in `packages/helpers/src/lib/pagination.ts` is 60, so a directory page fits.
- Upsert and delete accept 1 through 100 rows. Over that, or an empty array, is `rejected`. The caller loops.
- Document string values at most 10000 characters.

### Disabled engine

`enabled` is false. `search` returns `{ status: 'unavailable' }`. Every write and `waitForTask` returns `{ status: 'skipped' }`. No HTTP.

### Meilisearch driver

`createDirectoryFilterEngine` returns the disabled engine or the Meilisearch driver. The switch has one arm, `meilisearch`. A future engine is another arm and another class. Callers keep using `DirectoryFilterEngine`.

Base URL is the configured URL with one trailing slash removed. `fetchWithTimeout` only. `redirect: 'error'`. Header `Authorization: Bearer <api key>` and, when there is a body, `Content-Type: application/json`. Never put the key in the URL or the logs. Do not log the query, document bodies, or response hits. A log line may include the index uid, the HTTP status, and `taskUid`.

Timeouts and `maxBodyBytes`:

| Call | timeoutMs | maxBodyBytes |
| --- | --- | --- |
| search | 1500 | 1048576 |
| ensure, settings, upsert, delete, one task poll | 10000 | 65536 |

Map failures: thrown abort or timeout → `timeout`; thrown network error → `unavailable`; HTTP status >= 500 → `unavailable`; HTTP 4xx → `rejected`. Do not throw these out of the engine methods.

Paths:

- `GET /indexes/{uid}` — 200 means `{ status: 'ready' }`. 404 continues to create. Other statuses use the map above.
- `POST /indexes` body `{ "uid", "primaryKey": "id" }` — 202 with a numeric `taskUid` means `{ status: 'accepted', taskUid }`.
- `PATCH /indexes/{uid}/settings` body with `searchableAttributes`, `filterableAttributes`, `sortableAttributes`, and `rankingRules`. Ranking literals pass through. `{ attribute, direction: 'desc' }` becomes `desc(attribute)` and `asc` becomes `asc(attribute)`, after the name check. Do not send `wordPosition`, typo settings, embedders, synonyms, or a raw ranking string from the caller. v1.58 exactness matching needs word positions left at the engine default.
- `POST /indexes/{uid}/documents?primaryKey=id` body is the JSON array of documents.
- `POST /indexes/{uid}/documents/delete-batch` body is a JSON array of id strings.
- `POST /indexes/{uid}/search` body: `q`, `limit`, `offset`, `attributesToRetrieve: ["id"]`. Add `filter` only when the clause list is non-empty. Add `sort` only when the sort list is non-empty, as `attribute:asc` or `attribute:desc`. Read `hits[].id` when it is a string. Ignore every other stored field. `estimatedTotal` is `estimatedTotalHits` when that is a number, otherwise `hits.length`.
- `GET /tasks/{taskUid}` polls every 200ms. `succeeded` → `ready`. `failed` or `canceled` → `rejected`. The caller's `timeoutMs` is capped at 10000. `timeoutMs <= 0` is `rejected`. Each poll uses its own `fetchWithTimeout`.

Filter expression (`src/filterExpression.ts`): join clauses with ` AND `. `eq` is `attribute = value`. `in` is `attribute IN [value, value]`. Strings are wrapped in double quotes with `\` and `"` escaped. Numbers and booleans are unquoted. There is no OR and no raw fragment.

`initDirectoryFilterEngine` stores one engine from `createDirectoryFilterEngine`. `getDirectoryFilterEngine` throws `Directory filter engine is not initialized` when init has not run. `resetDirectoryFilterEngineForTests` clears it. Init is idempotent for the process: a second init replaces the stored engine (tests need that).

### Wire-up

`apps/api/src/index.ts`: after `initObservability(config.observability)`, call `initDirectoryFilterEngine(config.directoryFilter)`. Observability is first so `fetchWithTimeout` can attach a span.

`apps/workers/src/index.ts`: after `initObservability(getObservabilityConfig())` and after `validateStartupRequirements`, call `initDirectoryFilterEngine(readDirectoryFilterEngineConfig(process.env))`. Do not import config before validation. Do not gate init on a command category. The disabled engine does not open a connection.

Add `"@podverse/directory-filter-engine": "*"` to `apps/api/package.json` and `apps/workers/package.json` dependencies, alphabetically between `@podverse/billing` and `@podverse/extension-metrics-sdk`.

Add a project reference `{ "path": "../../packages/directory-filter-engine" }` in `apps/api/tsconfig.json` and `apps/workers/tsconfig.json` next to the podcast-index reference. `apps/api/tsconfig.prod.json` extends the app tsconfig and needs no extra reference.

`apps/api/package.json` `dev:watch` and `dev:inspect:watch`: add `--watch ../../packages/directory-filter-engine/dist` next to the other package dist watches.

Docker runtime copies, in `apps/api/Dockerfile` and `apps/workers/Dockerfile`, immediately after the `helpers-backend` dist copy:

```dockerfile
COPY --from=builder /opt/packages/directory-filter-engine/package.json ./packages/directory-filter-engine/
COPY --from=builder /opt/packages/directory-filter-engine/dist/ ./packages/directory-filter-engine/dist/
```

Do not add those lines to `apps/management-api/Dockerfile`.

Root `package.json`:

- Insert `packages/directory-filter-engine` in `build:packages` and `build:packages:prod` immediately before `packages/external-services-firebase` (after `helpers-backend` has already been built).
- Add a `watch:packages` entry `npm run build:watch -w packages/directory-filter-engine` with a 5 second sleep, and a short name in the concurrently `-n` list.

Build-order docs:

- `.llm/context/architecture.md` tier 4 row: add `directory-filter-engine` next to `external-services-podcast-index`.
- `docs/development/AGENTS-REFERENCE.md` package build order step 4: name `directory-filter-engine` with the external-services packages.
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`: name it in the sentence that lists those packages.

Then, from the repo root, update the lockfile. `make sync_lockfile`, then `./scripts/development/update-lockfile-linux.sh`. Commit the resulting `package-lock.json` with the rest of the change (the operator commits). Do not add a runtime dependency beyond the two `@podverse` packages and vitest.

## Contract for later areas

Area C and area D import `getDirectoryFilterEngine()` from `@podverse/directory-filter-engine` after this plan's init. They do not edit this package, the manifests, or the env keys.

- `engine.enabled === false` means the column match. Search is not called for an empty term; the client also rejects an empty query.
- Any search status other than `ok` (`unavailable`, `rejected`, `timeout`) means area D uses the column match. Hits are ids only. Area D loads those rows from Postgres, which still applies visibility. Do not render engine document fields.
- Writes: `skipped` means the engine is off. `ready` means the index is already there. `accepted` means a task was queued; `waitForTask` is how a caller waits, up to 10 seconds. `unavailable`, `rejected`, and `timeout` are logged. They must not fail the product save.
- Ranking area C should send, when a numeric popularity field exists on that index: `['words', 'typo', 'proximity', 'attribute', 'exactness', { attribute: 'popularity', direction: 'desc' }, 'sort']`. Exactness stays ahead of popularity. Do not turn word positions off.
- Index uids are lowercase and match the uid pattern. Area C chooses the uids. This client has no chip list.
- Batch size is at most 100 documents or ids per call.
- The engine does not tail Postgres. Area C sends adds, updates, and deletes.

## Do not

- Do not edit web, mobile, catalogs, ORM list SQL, workers index jobs, or plan 20's engine manifests.
- Do not add a route, an OpenAPI path, or a CI Meilisearch service.
- Do not require the engine at startup.
- Do not put the API key in a ConfigMap, a log line, or a URL.
