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

| Method | Path                            | Description                                |
| ------ | ------------------------------- | ------------------------------------------ |
| GET    | `/api/v2/database/tables`       | List allowlisted tables and their metadata |
| GET    | `/api/v2/database/:table/meta`  | Field metadata for one table               |
| POST   | `/api/v2/database/:table/query` | Query rows with filters, sorts, pagination |
| GET    | `/api/v2/database/:table/:id`   | One row by primary key                     |
| POST   | `/api/v2/database/:table`       | Create a row                               |
| PATCH  | `/api/v2/database/:table/:id`   | Update a row                               |
| DELETE | `/api/v2/database/:table/:id`   | Delete a row                               |

## Adding a table

Add an entry to `TABLE_POLICIES` in
[`tablePolicy.ts`](/apps/management-api/src/lib/database/tablePolicy.ts).

## Audit

Console writes insert into `database_audit_log` in the management database. The columns that
identify a change are `operation`, `table_name`, `row_id`, `before_snapshot`, `after_snapshot`,
`admin_account_id`, `request_id`, and `created_at`
([`databaseAuditLog.ts`](/apps/management-api/src/orm/entities/databaseAuditLog.ts)). Restore a
row from `before_snapshot`.
