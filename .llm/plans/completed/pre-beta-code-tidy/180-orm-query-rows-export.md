**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Export `readTypeOrmQueryRows` and switch the management API row copies

Plan 70 adds `readTypeOrmQueryRows` to `packages/orm/src/lib/queryResultRows.ts` and leaves it off the `@podverse/orm` barrel. The same function body is still local in two management API files. Export that one name, then delete those two locals. Admin sessions and second-factor rows are auth. The move cannot change behavior: each local body is the function below, each call keeps its argument, and no SQL, `WHERE`, written column, or surrounding comparison changes. A wrong branch would change which session or second-factor row is read.

## Rows

R52

## Runs after

70

## Files

- packages/orm/src/index.ts
- apps/management-api/src/orm/services/adminSession.ts
- apps/management-api/src/lib/auth/adminSecondFactorStore.ts

## Tests

Plan 70 already extends `packages/orm/src/lib/queryResultRows.test.ts` with the `readTypeOrmQueryRows` cases (plain array, `[rows, 2]`, `[rows, 0]`, nested arrays, `[rows, '2']`, length 3, and `null` / `undefined` / `{ rowCount: 1 }`). Leave that file as it is.

No new unit test, API integration test, Playwright spec, or Maestro flow. Routes, statuses, and response bodies stay as they are. `@podverse/orm` is already a dependency of `apps/management-api`.

## Release scratchpad

none

## Issue

none

## Export

In `packages/orm/src/index.ts`, insert this line immediately after `export { hashPassword } from './lib/password.js';`:

```typescript
export { readTypeOrmQueryRows } from './lib/queryResultRows.js';
```

Leave `readQueryResultRows` and `readTypeOrmStatementRowCount` off the barrel. Use a named export. `export * from './lib/queryResultRows.js'` would publish `readQueryResultRows`.

Leave `packages/orm/src/lib/queryResultRows.ts` as plan 70 wrote it.

## Call sites

`readTypeOrmQueryRows` is this body. Confirm each local `returnedRows` matches it before deleting. If a body differs, stop.

```typescript
function readTypeOrmQueryRows(result: unknown): unknown[] {
  if (!Array.isArray(result)) {
    return [];
  }
  if (result.length === 2 && Array.isArray(result[0]) && typeof result[1] === 'number') {
    return result[0];
  }
  return result;
}
```

In `adminSession.ts`, add `readTypeOrmQueryRows` to the existing value import from `@podverse/orm`:

```typescript
import { generateRandomIdText, readTypeOrmQueryRows } from '@podverse/orm';
```

Replace the function name `returnedRows` with `readTypeOrmQueryRows` at each call. Keep the argument and the expression around it:

- `returnedRows(result)[0]`
- `returnedRows(locked)[0]`
- `returnedRows(updated)[0]`
- `returnedRows(result).map(readSessionRow)`

Delete the local `returnedRows` and the comment directly above it (`SELECT and INSERT return the rows; UPDATE and DELETE return [rows, rowCount].`). Leave `statementRowCount` and every `statementRowCount(...)` call as they are. Plan 181 switches that function.

In `adminSecondFactorStore.ts`, add this value import immediately after the `@podverse/helpers-backend` type import:

```typescript
import { readTypeOrmQueryRows } from '@podverse/orm';
```

Replace the function name `returnedRows` with `readTypeOrmQueryRows` at each call. Keep the argument and the expression around it:

- `readRecord(returnedRows(result)[0])`
- `for (const value of returnedRows(result))`
- `returnedRows(result).length > 0`

Delete the local `returnedRows`. This file has no `statementRowCount`.

## Leave as it is

- SQL strings, parameter lists, and comparisons in both files.
- `statementRowCount` in `adminSession.ts`.
- `postgresRowCount` in `packages/orm/src/services/feed/feed.ts`.
- `returnedRows` in `packages/orm/src/services/stats/recommendationsRefresh.ts`. That function returns a length, not rows.
- `packages/orm/src/lib/queryResultRows.ts` and its test.
