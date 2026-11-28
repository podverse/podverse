**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R43, R44, R45

## Runs after

none

## Files

- apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts
- apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLoopLib.ts
- apps/workers/src/commands/orm/v4Rehearsal/rehearsalPhaseHandlers.ts
- apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.ts
- apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.test.ts
- apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts
- apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts

## Tests

Existing unit tests cover the predicate and the parsers that call it. Do not add a test. Do not change assertions.

- `packages/helpers/src/lib/guards.test.ts` expects `isPlainObject({ value: true })` true and `isPlainObject([])` false. Do not edit that file.
- `apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.test.ts` parses rehearsal log JSON through `rehearsalLog.ts`.
- `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLoopLib.test.ts` calls `parseStoredRun` and `parseStoredPick`.
- `apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.test.ts` reads verify rows.

No API integration, Playwright spec, or Maestro flow. Query text, written columns, and log files stay as they are.

## Release scratchpad

none

## Issue

none

## Change

`isPlainObject` in `packages/helpers/src/lib/guards.ts` is already exported from `@podverse/helpers` (`export * from './lib/guards.js'` in `packages/helpers/src/index.ts`). Do not edit that package.

Nine local predicates are that function. Each one is:

```typescript
return typeof value === 'object' && value !== null && !Array.isArray(value);
```

| File | Symbol | About |
| --- | --- | --- |
| `verifyAccount.ts` | `isRecord` | just before `rowsOf` |
| `runFullRehearsalLoopLib.ts` | `isRecord` | after `parseStoredPick` |
| `rehearsalPhaseHandlers.ts` | `isRecord` | just before `isRehearsalStopped` |
| `rehearsalLog.ts` | `isRecord` | just before `readString` |
| `rehearsalLog.test.ts` | `isRecord` | just before `record` |
| `replayLegacyRows.ts` | `isRecord` | just before `parseLimit` |
| `copyAccountLibrary.ts` | `isRecord` | just after `optionValue` |
| `seedCatalogApply.ts` | `isRecord` | just before `rowsOf` |
| `copyAccountLibraryApply.ts` | `isRow` | just before `rowsOf` |

`isRow` is the same body under another name. `rowsOf` and `updateReturningRows` in `copyAccountLibraryApply.ts` call `isRow`.

For every value, including null, arrays, dates, and functions, `isPlainObject` returns the same boolean and narrows to `Record<string, unknown>`. Arrays stay rejected. Dates stay accepted. That is why replacing the predicate cannot change which query rows, log objects, or stored-run objects are kept.

Call `isPlainObject`. Do not call `isObjectLike`. `isObjectLike` returns true for arrays, and these readers must keep rejecting arrays.

In each production file, import `isPlainObject` from `@podverse/helpers` on a value-import line. Keep existing `import type` lines separate. When the file already has a value import from `@podverse/helpers`, add `isPlainObject` to that import. Do not add a second import from that module.

- `verifyAccount.ts` already imports `AccountMembershipEnum` and other values from `@podverse/helpers`.
- `rehearsalPhaseHandlers.ts` already imports `ONE_HOUR_MS`.
- `rehearsalLog.ts` already imports `FEED_PARSE_FAILURE_REASONS`. The `import type { FeedParseFailureReason }` line stays its own line.
- `copyAccountLibraryApply.ts` already imports `ADD_BY_RSS_DIRECTORY_MATCH_MAX_FEEDS` and other values. The `import type { DTORemovedSource }` line stays its own line.
- `seedCatalogApply.ts` already imports `MediumEnum` and `MQ_QUEUES`.
- `runFullRehearsalLoopLib.ts`, `replayLegacyRows.ts`, and `copyAccountLibrary.ts` have no `@podverse/helpers` import. Add one value import.

Delete each local function first. Then replace every remaining `isRecord(` with `isPlainObject(`. In `copyAccountLibraryApply.ts`, delete `isRow`, then replace every remaining `isRow(` with `isPlainObject(`. Do not rename a `function` declaration into `function isPlainObject`. Leave `rowsOf` and `updateReturningRows` in place; they keep filtering with the shared predicate.

In `rehearsalLog.test.ts`, import `isPlainObject` from `@podverse/helpers` and use it inside `record`. Delete the local `isRecord`. Do not change `throw new Error('expected object')` or any `expect`.

## Do not

- Do not edit `apps/workers/src/commands/orm/notifications/notificationsTestPushLib.ts`. Its `isRecord` is `typeof value === 'object' && value !== null` and returns true for arrays. That file is notifications and stays as it is.
- Do not edit `packages/helpers`.
- Do not edit parser, addByRSS, startup, or billing paths.
- Do not change `rowsOf`, `readString`, `textOrNull`, `optionValue`, `hasOption`, `integerOrNull`, or `flag`. A later plan switches the trim helpers. This plan only switches the plain-object predicate.
- Do not add a comment that says a local function was removed.
