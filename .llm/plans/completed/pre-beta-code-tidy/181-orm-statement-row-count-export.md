**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Export `readTypeOrmStatementRowCount` and switch the admin session copy

Plan 70 adds `readTypeOrmStatementRowCount` to `packages/orm/src/lib/queryResultRows.ts` and leaves it off the `@podverse/orm` barrel. Plan 180 exports `readTypeOrmQueryRows` only. The same affected-row body is still local as `statementRowCount` in `adminSession.ts`. Export this second name, then delete that local. Admin sessions are auth. The move cannot change behavior: the local body is the function below, each call keeps its argument, and no SQL, `WHERE`, written column, or surrounding comparison changes. A wrong branch would change whether a revoke or a delete counts as success.

## Rows

R52

## Runs after

70, 180

## Files

- packages/orm/src/index.ts
- apps/management-api/src/orm/services/adminSession.ts

## Tests

Plan 70 already extends `packages/orm/src/lib/queryResultRows.test.ts` with the `readTypeOrmStatementRowCount` cases (`[rows, 3]`, `[rows, 0]`, `NaN`, `Infinity`, a string count, `{ rowCount: 4 }`, `{ rowCount: 0 }`, `{ rowCount: NaN }`, and `null` / `undefined` / `[]`). Leave that file as it is.

No new unit test, API integration test, Playwright spec, or Maestro flow. Routes, statuses, and response bodies stay as they are.

## Release scratchpad

none

## Issue

none

## Export

Plan 180 inserts this line in `packages/orm/src/index.ts` immediately after `export { hashPassword } from './lib/password.js';`:

```typescript
export { readTypeOrmQueryRows } from './lib/queryResultRows.js';
```

Replace that line with:

```typescript
export { readTypeOrmQueryRows, readTypeOrmStatementRowCount } from './lib/queryResultRows.js';
```

Those two names are the whole export from `queryResultRows.js`. Leave `readQueryResultRows` off the barrel. Use this named export. `export * from './lib/queryResultRows.js'` would publish `readQueryResultRows`.

Leave `packages/orm/src/lib/queryResultRows.ts` as plan 70 wrote it.

## Call site

`readTypeOrmStatementRowCount` is this body. Confirm the local `statementRowCount` in `adminSession.ts` matches it before deleting. If the body differs, stop.

```typescript
function readTypeOrmStatementRowCount(result: unknown): number {
  if (Array.isArray(result)) {
    const count = result[1];
    if (typeof count === 'number' && Number.isFinite(count)) {
      return count;
    }
  }
  if (typeof result === 'object' && result !== null) {
    const rowCount = Reflect.get(result, 'rowCount');
    if (typeof rowCount === 'number' && Number.isFinite(rowCount)) {
      return rowCount;
    }
  }
  return 0;
}
```

Plan 180 leaves this import in `adminSession.ts`:

```typescript
import { generateRandomIdText, readTypeOrmQueryRows } from '@podverse/orm';
```

Replace it with:

```typescript
import {
  generateRandomIdText,
  readTypeOrmQueryRows,
  readTypeOrmStatementRowCount,
} from '@podverse/orm';
```

Replace the function name `statementRowCount` with `readTypeOrmStatementRowCount` at each call. Keep the argument and the expression around it:

- `statementRowCount(result) > 0`
- `return statementRowCount(result)`

Delete the local `statementRowCount`.

## Leave as it is

- SQL strings, parameter lists, and the `> 0` checks in `adminSession.ts`.
- `readTypeOrmQueryRows` call sites. Plan 180 already switched those.
- `apps/management-api/src/lib/auth/adminSecondFactorStore.ts`. It has no `statementRowCount`.
- `postgresRowCount` in `packages/orm/src/services/feed/feed.ts`. That reader returns `NaN` and `Infinity`.
- `returnedRows` in `packages/orm/src/services/stats/recommendationsRefresh.ts`.
- `packages/orm/src/lib/queryResultRows.ts` and its test.
