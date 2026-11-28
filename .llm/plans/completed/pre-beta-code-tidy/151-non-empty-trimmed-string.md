**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R43, R44, R45

## Runs after

150

## Files

- apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts
- apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts
- apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts
- apps/workers/src/commands/orm/v4Library/replayLegacyRowsLib.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibraryLib.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts
- apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts
- apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts
- apps/workers/src/commands/orm/v4Catalog/seedAccountCatalogLib.ts
- apps/workers/src/commands/orm/v4Catalog/seedStageCatalog.ts
- apps/workers/src/commands/orm/v4Catalog/seedStageCatalogLib.ts
- apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts
- apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts
- apps/workers/src/commands/dev/devSeedLocalUserContent.ts

## Tests

Existing unit tests cover the helper and the call sites that lock trim versus blank. Do not add a test. Do not change assertions.

- `packages/helpers/src/lib/guards.test.ts` expects `toNonEmptyTrimmedString(' value ')` to be `'value'` and `toNonEmptyTrimmedString('   ')` to be null. It expects `getNonEmptyTrimmedStringProperty({ message: ' Problem ' }, 'message')` to be `'Problem'`. Do not edit that file.
- `apps/workers/src/commands/orm/v4Library/replayLegacyRowsLib.test.ts` expects `contextText` of `' abc1234 '` to be `'abc1234'` and `contextText` of `''` to be null. Leave that test calling `contextText`.
- `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.test.ts` expects a missing `--stage`, `stage: ''`, and `stage: '   '` to throw `Missing --stage.`. It expects a missing `--limit` to return null, and `limit: ''` to throw `--limit must be a whole number.`. It expects a blank `--run-id` with `--resume` to throw `Missing --run-id.`.
- `apps/workers/src/commands/orm/v4Library/copyAccountLibraryLib.test.ts` expects `parsePodcastIndexId('920666')` to be `920666`.

No API integration, Playwright spec, or Maestro flow. Ids, feed URLs, and flags that these readers return stay the same.

## Release scratchpad

none

## Issue

none

## Change

`toNonEmptyTrimmedString` and `getNonEmptyTrimmedStringProperty` live in `packages/helpers/src/lib/guards.ts` and are already exported from `@podverse/helpers`. Do not edit that package.

`toNonEmptyTrimmedString` returns null for null, undefined, a non-string, and a string that is empty after trim. Otherwise it returns the trimmed string.

These local functions are that contract. Delete each one and call `toNonEmptyTrimmedString` at the call site.

| File | Delete | Call sites pass |
| --- | --- | --- |
| `verifyAccount.ts` | `trimmed` (the function above `distinctText`) and `textOrNull` | `string`, `string \| null \| undefined`, or `unknown` |
| `copyAccountLibrary.ts` | `optionValue` and `textOrNull` | `args[name]`, or `unknown` column values |
| `copyAccountLibraryLib.ts` | `blankToNull` | `string \| null \| undefined`, including inside `parsePodcastIndexId` |
| `copyAccountLibraryApply.ts` | `trimmedId` | `string \| null \| undefined` |
| `seedCatalogApply.ts` | exported `textOrNull` | `unknown` column values |
| `seedAccountCatalogLib.ts` | `blankToNull` | `string \| null \| undefined` |
| `seedStageCatalogLib.ts` | `blankToNull` | `string \| null \| undefined` |
| `seedAccountCatalog.ts` | `optionValue` | `args['v4-id']` inside `v4SeedAccountCatalog` |
| `seedAccountIdentity.ts` | `optionValue` | `args['v4-id']` inside `v4SeedAccountIdentity` |

`optionValue(args, name)` is `toNonEmptyTrimmedString(args[name])`. `args[name]` is `string | string[] | undefined`. A string array is not a string, so both return null. A missing key is undefined, so both return null. `'  value  '` becomes `'value'`. `''` and `'   '` become null.

Replace each `optionValue(args, '…')` with `toNonEmptyTrimmedString(args['…'])` using the same key string. Keep every `hasOption` check. Missing `--limit` and blank `--limit` stay different in `limitOrNull` inside `runFullRehearsalLib.ts`: `hasOption` is false when the key is absent, and `toNonEmptyTrimmedString` is null when the key is present and blank. Do not drop that `hasOption` check.

In `runFullRehearsalLib.ts`, `runIdOrNull` may keep `hasOption(args, 'run-id') ? toNonEmptyTrimmedString(args['run-id']) : null`.

`contextText` in `replayLegacyRowsLib.ts` stays exported. Replace its body with:

```typescript
export function contextText(context: Record<string, unknown>, key: string): string | null {
  return getNonEmptyTrimmedStringProperty(context, key);
}
```

Do not rename `contextText`. Do not edit `replayLegacyRows.ts` call sites of `contextText`. Do not edit `replayLegacyRowsLib.test.ts`. Recorded context objects are plain data properties, and `getNonEmptyTrimmedStringProperty` trims those the same way `contextText` does today, including `' abc1234 '` and `''`.

`readPodcastIndexTitle` in `devSeedLocalUserContent.ts` already returns null unless `response.feed` is an object. Replace the `title` trim with `return toNonEmptyTrimmedString(title);`. A non-string `title` still returns null.

Importers of `textOrNull` from `seedCatalogApply.ts` switch to `toNonEmptyTrimmedString` and drop `textOrNull` from that import:

- `seedAccountCatalog.ts`
- `seedStageCatalog.ts`
- `importFlaggedFeeds.ts`

`replayLegacyRows.ts` imports `assertLocalDatabase`, `hasOption`, `optionValue`, `readLocalCatalog`, and `readV4References` from `copyAccountLibrary.ts`. Remove only `optionValue` from that import. `runFullRehearsalLib.ts` imports `hasOption` and `optionValue` from `copyAccountLibrary.ts`. Remove only `optionValue`. Keep `hasOption` imported from `copyAccountLibrary.ts`. Plan 152 moves `hasOption`.

Delete each local trim function before replacing call names, so a `function textOrNull` or `function optionValue` declaration is not rewritten into a second `toNonEmptyTrimmedString`.

Where plan 150 added `import { isPlainObject } from '@podverse/helpers'`, add `toNonEmptyTrimmedString` to that same value import. Where the file already imports values from `@podverse/helpers`, add the symbol there. Do not add a second import from `@podverse/helpers`. Keep `import type` on its own line.

`replayLegacyRowsLib.ts` has no helpers import. Add `import { getNonEmptyTrimmedStringProperty } from '@podverse/helpers';`.

`runFullRehearsalLib.ts` and `seedAccountCatalogLib.ts` have no helpers import. Add a value import of `toNonEmptyTrimmedString`.

`seedAccountIdentity.ts` already imports values from `@podverse/helpers` (`AccountMembershipEnum` and the names next to it). Add `toNonEmptyTrimmedString` there.

`devSeedLocalUserContent.ts` already imports `MediumEnum` and `SharableStatusEnum`. Add `toNonEmptyTrimmedString` there.

`seedStageCatalogLib.ts` already imports `FEED_PARSE_FAILURE_REASONS`. Add `toNonEmptyTrimmedString` there. Leave `import type { FeedParseFailureReason }` on its own line.

`copyAccountLibraryLib.ts` already imports values from `@podverse/helpers`. Add `toNonEmptyTrimmedString` there. Leave `import type { QueueResourceMigrationTier }` on its own line.

A string, null, or undefined that these functions accept today still trims to the same string or null. A non-string still becomes null. Stored ids and flags do not change.

## Do not

- Do not edit `optionalText` or `requiredText` in `writeLegacyPodcastMap.ts`. A non-string throws `Could not read the v4 catalog.` `toNonEmptyTrimmedString` would return null instead.
- Do not edit `trimmed` in `localDatabaseImage.ts`. It returns `stored(env, key).trim()`, and an empty string stays an empty string.
- Do not edit `apps/workers/src/commands/billing/`. `optionValue` there is the same trim, and billing stays out of this set.
- Do not edit `integerOrNull`. The copy in `verifyAccount.ts` parses a digit string. The copies in `copyAccountLibrary.ts` and `seedCatalogApply.ts` accept only a number.
- Do not edit `hasOption`. Plan 152 moves it.
- Do not edit `packages/helpers`.
- Do not add a comment that says a local function was removed.
