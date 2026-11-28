**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md` (rewrite)
- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` (delete)

## Tests

none

## Release scratchpad

none

## Issue

none

`00-REQUEST.md` says this set does not get an issue. The stale allowlist is a docs problem this plan fixes. No product bug to file.

## Task

One operator page for the management database console. The rollout page restates it and still describes a three-table staged release (`feed`, `feed_flag_status`, `feed_flag_status_reason`) that `TABLE_POLICIES` no longer matches. Fold the enable and disable steps into the console page, then delete the rollout page.

Edit only the two files under ## Files. Leave `DB-MIGRATIONS.md`, `LINEAR-MIGRATIONS.md`, and `DB-USERS.md` unchanged. Leave `docs/operations/DOCS-OPERATIONS.md`, `README.md`, `AGENTS.md`, `.cursor/`, and `docs/proposals/` unchanged. Area V removes the rollout link.

## What is wrong today

`MANAGEMENT-DATABASE-CONSOLE.md` "Currently allowlisted tables" lists `feed`, `feed_flag_status`, and `feed_flag_status_reason`, and it lists writable `feed` fields `feed_flag_status_id`, `feed_flag_status_reason_id`, `feed_flag_status_reason_note`, and `parsing_priority`.

`TABLE_POLICIES` in `apps/management-api/src/lib/database/tablePolicy.ts` is the allowlist. It has no `feed_flag_status` or `feed_flag_status_reason`. Writable `feed` fields there are `spam_item_limit_override`, `max_response_body_bytes_override`, and `parsing_priority`. Copying that array into the doc is how this page went stale. The doc points at `tablePolicy.ts` and does not paste the array.

`MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` repeats the same three tables, the same env var, and a post-release checklist. The checklist has no remaining reader. Keep the enable and disable steps. Drop the phase list and the checklist.

Both pages send the reader to "management-api ops runbooks" for audit rollback. No such runbook exists. Say where the audit row lives and which columns hold the previous values.

## Write this page

Replace `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md` with the page below. Follow `.cursor/rules/markdown-formatting.mdc` when writing the doc (100-character lines, aligned tables, blank lines around headings, lists, and fences). Keep the facts and the order.

```markdown
# Management Database Console

The management database console lets an admin browse and change rows in the app database
(`podverse_app`) from management-web. The allowlist is `TABLE_POLICIES` in
`apps/management-api/src/lib/database/tablePolicy.ts`.

## Architecture

- **Backend**: `apps/management-api` exposes REST endpoints under `/api/v2/database/` that read
  and write the app database.
- **Frontend**: `apps/management-web` renders table browsers and forms from the metadata those
  endpoints return.
- **Policy**: `TABLE_POLICIES` in
  [`tablePolicy.ts`](/apps/management-api/src/lib/database/tablePolicy.ts).
- **Audit**: Each write inserts a row in `database_audit_log` in the management database.

## Permissions

Access uses the CRUD bitmask on the table's `permissionResource`. A superuser skips the check
(`requireCrud` in `apps/management-api/src/lib/authz/requireCrud.ts`).

| Bit | Operation |
| --- | --------- |
| 1   | Create    |
| 2   | Read      |
| 4   | Update    |
| 8   | Delete    |

Example: `feeds_crud = 6` is read and update.

## Query bounds

Caps enforced by `querySchema`, `filterSchema`, and `mutationSchema` in
[`database.ts`](/apps/management-api/src/routes/database.ts):

| Parameter                | Limit          |
| ------------------------ | -------------- |
| Max page size            | 100            |
| Max filters per query    | 10             |
| Max sort clauses         | 3              |
| Max values per IN filter | 50             |
| Max LIKE value length    | 100 characters |
| Max mutation fields      | 20             |

## Writes

`MGMT_DB_ALLOWED_WRITE_TABLES` is a comma-separated list of table names. `tablePolicy.ts` reads
it into `ALLOWED_WRITE_TABLES`.

`TABLE_POLICIES` uses three write rules:

- `readOnly: true` stays read-only. The env var does not open it. `person` and the
  `stats_popularity_*` tables use this.
- `readOnly: false` is writable without the env var. `feed_takedown_reason` uses this.
- `readOnly: !ALLOWED_WRITE_TABLES.includes('<table>')` stays read-only until that table name is
  in the env var. `feed`, `billing_product`, and `billing_price` use this, and so does every
  other entry written the same way.

To open writes on a gated table, set the variable on the management-api deployment to the table
names that should accept writes, then redeploy. Example: `MGMT_DB_ALLOWED_WRITE_TABLES=feed`.

To close writes on a gated table, remove its name from the variable, or unset the variable, and
redeploy.

To close the console for one admin, clear that admin's read bit on the table's permission
resource. To close writes on every table, including entries with `readOnly: false`, set
`readOnly: true` on those entries in `tablePolicy.ts` and redeploy.

## API endpoints

Handlers are in [`database.ts`](/apps/management-api/src/routes/database.ts). The router is
mounted at `/api/v2/database` (`API_PREFIX` + `API_VERSION` on management-api).

| Method | Path                              | Description                                |
| ------ | --------------------------------- | ------------------------------------------ |
| GET    | `/api/v2/database/tables`         | List allowlisted tables and their metadata |
| GET    | `/api/v2/database/:table/meta`    | Field metadata for one table               |
| POST   | `/api/v2/database/:table/query`   | Query rows with filters, sorts, pagination |
| GET    | `/api/v2/database/:table/:id`     | One row by primary key                     |
| POST   | `/api/v2/database/:table`         | Create a row                               |
| PATCH  | `/api/v2/database/:table/:id`     | Update a row                               |
| DELETE | `/api/v2/database/:table/:id`     | Delete a row                               |

## Adding a table

Add an entry to `TABLE_POLICIES` in
[`tablePolicy.ts`](/apps/management-api/src/lib/database/tablePolicy.ts).

## Audit

Console writes insert into `database_audit_log` in the management database. The columns that
identify a change are `operation`, `table_name`, `row_id`, `before_snapshot`, `after_snapshot`,
`admin_account_id`, `request_id`, and `created_at`
([`databaseAuditLog.ts`](/apps/management-api/src/orm/entities/databaseAuditLog.ts)). Restore a
row from `before_snapshot`.
```

Leave out of the new page:

- The old allowlist table and any fresh paste of `TABLE_POLICIES` or writable-field lists.
- Phase 1 / Phase 2 / Phase 3 from the rollout page.
- The post-release monitoring checklist.
- The "Database Migrations" table at the bottom of the current console page.
- Any pointer at a management-api ops runbook or an allowlist checklist. Those pages are not in the repo.

## Delete

Delete `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` after the console page contains the enable and disable steps.

## Links inside these files

The new page's links to TypeScript files use a repo-root path with a leading `/`. No link in `docs/operations/database/` points at the rollout file today. After the delete, grep `docs/operations/database/` for `MANAGEMENT-DATABASE-CONSOLE-ROLLOUT` and leave that tree with zero matches.

## Path change for later prompts

- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` → `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md` (merged, then the rollout file is deleted)

`docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md` keeps its path. The only inbound link to the rollout file is the row in `docs/operations/DOCS-OPERATIONS.md` (area V). No `.cursor/` file, `AGENTS.md`, comment, or `docs/proposals/` page links to it.
