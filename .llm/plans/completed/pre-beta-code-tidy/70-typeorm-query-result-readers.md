**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R19, R20, R21

## Runs after

none

## Files

- packages/orm/src/lib/queryResultRows.ts
- packages/orm/src/lib/queryResultRows.test.ts
- packages/orm/src/services/account/accountApiKey.ts
- packages/orm/src/services/account/accountSession.ts
- packages/orm/src/services/account/accountSecondFactorStore.ts
- packages/orm/src/services/accountContentLog.ts
- packages/orm/src/services/archivedFollowConversion.ts
- packages/orm/src/services/archiver.ts
- packages/orm/src/services/stats/statsPopularityRefresh.ts
- packages/orm/src/services/stats/statsDailyDevSeed.ts

## Tests

Update `packages/orm/src/lib/queryResultRows.test.ts`. No API integration, Playwright, or Maestro. The SQL strings, parameters, and call-site comparisons (`> 0`, `[0]`, returned counts) stay as they are, so this plan does not add a route or handler test.

## Release scratchpad

none

## Issue

none

## What this is

`packages/orm/src/lib/queryResultRows.ts` already exports `readQueryResultRows`. Two other readers of a TypeORM `query()` result are copied verbatim and are not that function.

`readTypeOrmQueryRows` is the body of local `returnedRows` in:

- `returnedRows` in `packages/orm/src/services/account/accountApiKey.ts` (about line 166)
- `returnedRows` in `packages/orm/src/services/account/accountSession.ts` (about line 380)
- `returnedRows` in `packages/orm/src/services/account/accountSecondFactorStore.ts` (about line 5)

`readTypeOrmStatementRowCount` is the body of local `statementRowCount` and of `updatedRowCount`:

- `statementRowCount` in `accountApiKey.ts` (about line 176)
- `statementRowCount` in `accountSession.ts` (about line 390)
- `statementRowCount` in `packages/orm/src/services/accountContentLog.ts` (about line 351)
- `statementRowCount` in `packages/orm/src/services/archivedFollowConversion.ts` (about line 405)
- `statementRowCount` in `packages/orm/src/services/archiver.ts` (about line 597)
- `statementRowCount` in `packages/orm/src/services/stats/statsPopularityRefresh.ts` (about line 87)
- `updatedRowCount` in `packages/orm/src/services/stats/statsDailyDevSeed.ts` (about line 104)

`archiver.ts` only adds blank lines. The conditions match.

Account API keys, account sessions, and second-factor rows are auth. The move cannot change behavior because each local function is deleted only after the shared function is that same body, and every call keeps the same argument. No SQL, no `WHERE`, no written column, and no comparison around the returned number or row changes. A wrong branch would change whether a delete counts as success or which row a session load reads, which is why the tests below lock the branches that differ from the neighbors.

## Add these two functions

Append them to `queryResultRows.ts` under `readQueryResultRows`. Do not change `readQueryResultRows`. Do not add an export in `packages/orm/src/index.ts`. Callers inside this package import `@orm/lib/queryResultRows.js`, which is how `feed.ts` already imports `readQueryResultRows`.

```typescript
/** SELECT and INSERT return the rows; UPDATE and DELETE return `[rows, rowCount]`. */
export function readTypeOrmQueryRows(result: unknown): unknown[] {
  if (!Array.isArray(result)) {
    return [];
  }
  if (result.length === 2 && Array.isArray(result[0]) && typeof result[1] === 'number') {
    return result[0];
  }
  return result;
}

/** Affected-row count from a TypeORM `query()` result: tuple slot 1, or `rowCount`. */
export function readTypeOrmStatementRowCount(result: unknown): number {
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

Copy those conditions. Do not replace either function with `readQueryResultRows`.

`readQueryResultRows` returns the first element whenever that element is an array, and returns `null` for a non-array. `readTypeOrmQueryRows` unwraps only a length-2 tuple whose second slot is a `number`, and returns `[]` for a non-array. `[[{ id: 1 }], [{ id: 2 }]]` stays the outer array. `[rows, '3']` stays the outer array.

`postgresRowCount` in `packages/orm/src/services/feed/feed.ts` (about line 660) returns any `typeof === 'number'` value, including `NaN` and `Infinity`. This helper returns `0` unless `Number.isFinite`. Do not edit `postgresRowCount` and do not point `feed.ts` at the new helper.

## Tests before switching call sites

Extend `queryResultRows.test.ts`. Keep the existing `readQueryResultRows` cases. One `it` per new function is enough. Each case below is a branch a merge with the neighbor functions would change.

`readTypeOrmQueryRows`:

- A plain row array is returned as the same array (`toBe`).
- `[rows, 2]` returns `rows` (`toBe`), when `rows` is an array.
- `[rows, 0]` returns `rows`. `0` is a number, so the tuple still unwraps.
- `[[{ id: 1 }], [{ id: 2 }]]` returns that outer array (`toBe`), not the inner array.
- `[rows, '2']` returns the outer array.
- A length-3 array `[rows, 2, 'extra']` returns the outer array.
- `null`, `undefined`, and `{ rowCount: 1 }` return a new empty array (`toEqual([])`).

`readTypeOrmStatementRowCount`:

- `[rows, 3]` is `3`. `[rows, 0]` is `0`.
- `[rows, NaN]` is `0`. `[rows, Infinity]` is `0`.
- `[rows, '3']` is `0`.
- `{ rowCount: 4 }` is `4`. `{ rowCount: 0 }` is `0`. `{ rowCount: NaN }` is `0`.
- `null`, `undefined`, and `[]` are `0`.

## Switch call sites

Import `readTypeOrmQueryRows` and `readTypeOrmStatementRowCount` from `@orm/lib/queryResultRows.js` in the files that call them. `accountSecondFactorStore.ts` needs only `readTypeOrmQueryRows`. `accountContentLog.ts`, `archivedFollowConversion.ts`, `archiver.ts`, `statsPopularityRefresh.ts`, and `statsDailyDevSeed.ts` need only `readTypeOrmStatementRowCount`.

Replace every call of the local `returnedRows` with `readTypeOrmQueryRows`. Replace every call of the local `statementRowCount` and the local `updatedRowCount` with `readTypeOrmStatementRowCount`. Then delete those local functions, including the comment above `returnedRows` in `accountApiKey.ts` and `accountSession.ts` (that comment now lives on the shared function).

Leave every SQL string, parameter list, and surrounding expression as it is. Examples that must stay: `statementRowCount(result) > 0`, `returnedRows(result)[0]`, `return statementRowCount(result)`, and `return updatedRowCount(result)`.

## Leave these alone

- `readQueryResultRows` and its current tests.
- `packages/orm/src/index.ts`.
- `postgresRowCount` in `packages/orm/src/services/feed/feed.ts`.
- `returnedRows` in `packages/orm/src/services/stats/recommendationsRefresh.ts`. That function returns a number (`Array.isArray(result) ? result.length : 0`), not rows.
- `rowsWrittenFrom` in `statsPopularityRefresh.ts`. It throws when the upsert shape is wrong.
- `firstRowValue` in `packages/orm/src/services/stats/statsEventPartitions.ts`.
- `returnedRowCount` in `packages/orm/src/services/removedReferences.ts`.
- `apps/management-api/src/orm/services/adminSession.ts` and `apps/management-api/src/lib/auth/adminSecondFactorStore.ts`. They have the same two bodies. A later step switches them after the barrel export. This plan does not edit them.
- Entities, migration SQL, and any other integer or row parser.
