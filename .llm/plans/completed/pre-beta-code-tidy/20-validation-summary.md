**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the startup validation summary counts

`buildValidationSummary` in `apps/workers/src/lib/startup/validation.ts` and the inline blocks under the comment `Calculate summary` in the API, the management API, and both web `validate-env.ts` scripts count `total`, `passed`, `failed`, `requiredMissing`, `skipped`, and `defaultsUsed` with the same filters. Those counts decide the FATAL startup error. Move that function into `@podverse/helpers-config` and call it from those five sites.

## Rows

R4, R5, R6

## Runs after

none

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/api/src/lib/startup/validation.ts
- apps/management-api/src/lib/startup/validation.ts
- apps/workers/src/lib/startup/validation.ts
- apps/web/scripts/validate-env.ts
- apps/management-web/scripts/validate-env.ts

## Tests

Add the characterization cases below to `packages/helpers-config/src/startupValidation.test.ts` before switching callers. The summary object keeps the same `results` array the caller passed.

Cover these inputs:

- `[]` → every count is 0.
- One result with `isValid: false`, `isRequired: true`, `isSet: false` → `failed` 1, `requiredMissing` 1, `passed` 0, `skipped` 0, `defaultsUsed` 0, `total` 1.
- One result with `isValid: true`, `isSet: false`, `isRequired: false` → `skipped` 1, `passed` 0, `failed` 0, `requiredMissing` 0.
- One result with `isValid: true`, `isSet: true`, `message: 'Blank'` → `passed` 1, `defaultsUsed` 1.
- One result with `isValid: true`, `isSet: true`, `message: 'Use Default (30 days)'` → `passed` 1, `defaultsUsed` 1.
- One result with `isValid: true`, `isSet: true`, `message: 'Blank extra'` → `passed` 1, `defaultsUsed` 0. The blank check is `message === 'Blank'`.
- One result with `isValid: true`, `isSet: true`, `message: 'Skipped'` → `defaultsUsed` 0.
- One result with `isValid: true`, `isSet: false`, `isRequired: true` → `total` 1 and every other count 0. Passed requires set. Skipped requires optional. Failed requires invalid.

These existing tests stay as they are and must still pass. They already cover startup pass and fail:

- apps/api/src/test/podverse-test-env-startup.test.ts
- apps/management-api/src/test/podverse-test-env-startup.test.ts
- apps/management-api/src/lib/startup/exitCodes.test.ts
- apps/workers/src/lib/startup/validation.test.ts
- apps/workers/src/lib/startup/exitCodes.test.ts
- apps/workers/src/lib/startup/k8sEnvContract.test.ts

No new API integration file. No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add this export to `packages/helpers-config/src/startupValidation.ts`. `index.ts` already re-exports the module.

```typescript
/**
 * Counts for startup validation. Passed means valid and set. Skipped means optional and unset.
 * A default is valid, set, and either a message that contains "Use Default" or the exact message "Blank".
 */
export function buildValidationSummary(results: ValidationResult[]): ValidationSummary {
  const total = results.length;
  const passed = results.filter((r) => r.isValid && r.isSet).length;
  const failed = results.filter((r) => !r.isValid).length;
  const requiredMissing = results.filter((r) => r.isRequired && !r.isValid).length;
  const skipped = results.filter((r) => !r.isRequired && !r.isSet).length;
  const defaultsUsed = results.filter(
    (r) => r.isValid && r.isSet && (r.message.includes('Use Default') || r.message === 'Blank')
  ).length;
  return {
    total,
    passed,
    failed,
    requiredMissing,
    skipped,
    defaultsUsed,
    results,
  };
}
```

2. Add the characterization tests, then switch callers.

3. In `validateAllEnvironmentVariables` in `apps/api/src/lib/startup/validation.ts`, `apps/management-api/src/lib/startup/validation.ts`, `apps/web/scripts/validate-env.ts`, and `apps/management-web/scripts/validate-env.ts`, replace the block that starts at the comment `Calculate summary` with `return buildValidationSummary(results)`.

4. In `apps/workers/src/lib/startup/validation.ts`, delete the local `buildValidationSummary` (anchor: the comment `Build ValidationSummary from results`). Import `buildValidationSummary` from `@podverse/helpers-config` beside `displayValidationResults`. Leave the call in `validateStartupRequirements` as `const summary = buildValidationSummary(results)`.

Add the import to the existing `@podverse/helpers-config` value import in each file. Keep `import type` on its own line.

## Leave as it is

- `buildSummary` in `apps/web/sidecar/src/server.ts` and `apps/management-web/sidecar/src/server.ts`. Those files belong to area J.
- Each app's throw condition. API and workers throw when `summary.failed > 0`, and the message uses `requiredMissing` when that count is greater than 0. The management API throws only when `summary.requiredMissing > 0`. The web scripts call `process.exit(1)` when `requiredMissing > 0`.
- `displayValidationResults` in the API, the management API, and the two scripts.
- Env var names, categories, and which vars are pushed.
