**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R43, R44, R45

## Runs after

151

## Files

- apps/workers/src/commands/commandLineOption.ts
- apps/workers/src/commands/commandLineOption.test.ts
- apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts
- apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts
- apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsal.ts
- apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts
- apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts
- apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts
- apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts
- apps/workers/src/commands/orm/v4Catalog/writeLegacyPodcastMap.ts

## Tests

Add `apps/workers/src/commands/commandLineOption.test.ts` before switching callers. It imports `hasOption` from `./commandLineOption.js`.

Expect:

- `hasOption({}, 'dry-run')` is false.
- `hasOption({ 'dry-run': '' }, 'dry-run')` is true.
- `hasOption({ stage: 'pilot' }, 'stage')` is true.
- `hasOption({ max: ['1'] }, 'max')` is true.
- `hasOption(Object.create({ 'dry-run': '' }), 'dry-run')` is false.

Do not change assertions in `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.test.ts`. That file already calls `parseRehearsalArgs` with `resume: ''`, a missing `--stage`, and `stage: '   '`.

No API integration, Playwright spec, or Maestro flow. Flag names and the help text stay as they are.

## Release scratchpad

none

## Issue

none

## Change

`hasOption` is copied in five worker command files. Each body is:

```typescript
return Object.prototype.hasOwnProperty.call(args, name);
```

The export that rehearsal and replay already call is `hasOption` in `copyAccountLibrary.ts`, just above where `optionValue` used to be. Plan 151 deleted `optionValue`. `hasOption` is still there, and it is still exported.

Put that function in a new file `apps/workers/src/commands/commandLineOption.ts`. Named export `hasOption`. Import the args type on its own line:

```typescript
import type { CommandLineArgs } from '@workers/commands/index.js';

export function hasOption(args: CommandLineArgs, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(args, name);
}
```

Do not use `args[name] !== undefined`. A flag from `parseArgs` is the empty string, which is present. An inherited property is not an own flag, which is why the new test uses `Object.create`.

Write the test, then switch callers.

Delete the local `hasOption` from:

- `copyAccountLibrary.ts` (`v4CopyAccountLibrary` still calls it for `--help` and `--dry-run`)
- `seedAccountIdentity.ts` (`v4SeedAccountIdentity`)
- `seedAccountCatalog.ts` (`v4SeedAccountCatalog`)
- `importFlaggedFeeds.ts` (`v4ImportFlaggedFeeds`)
- `writeLegacyPodcastMap.ts` (`isDryRun` and `readOptionalInt` call it, and `v4WriteLegacyPodcastMap` calls it for `--help`)

Import `hasOption` from `@workers/commands/commandLineOption.js` in those five files and in:

- `replayLegacyRows.ts` (it currently imports `hasOption` from `./copyAccountLibrary.js`)
- `runFullRehearsal.ts` (it currently imports `hasOption` with `assertLocalDatabase` from `../v4Library/copyAccountLibrary.js`)
- `runFullRehearsalLib.ts` (it currently imports `hasOption` from `../v4Library/copyAccountLibrary.js`)

Keep `assertLocalDatabase`, `readLocalCatalog`, and `readV4References` imported from `copyAccountLibrary.ts`. Do not import `hasOption` from that file anymore. Do not leave a re-export there.

`runFullRehearsalLib.ts` still imports `toNonEmptyTrimmedString` from `@podverse/helpers` after plan 151. Leave that import. Add the `hasOption` import as its own line from `@workers/commands/commandLineOption.js`.

A present flag, including one whose value is `''`, stays present. A missing key stays absent. `--help` and `--dry-run` keep the same branch.

## Do not

- Do not edit `apps/workers/src/commands/billing/`. `processorProductAddLib.ts`, `importLegacyMembershipExpiry.ts`, and `checkoutChannelEnableLib.ts` each have the same `hasOption` body. Billing stays out of this set.
- Do not edit `isDryRun` in `verifiedPublisherLinks/backfill.ts` or `scheduledJob/runDue.ts`. Those use `args[key] !== undefined`, not `hasOwnProperty`.
- Do not change `isDryRun` in `writeLegacyPodcastMap.ts` beyond calling the shared `hasOption`. It still checks `dryRun`, `dry-run`, and `dry_run`.
- Do not add `optionValue` to the new file. Plan 151 replaced it with `toNonEmptyTrimmedString`.
- Do not edit `packages/helpers`.
- Do not add a comment that says the function moved.
