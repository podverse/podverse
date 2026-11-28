**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the retention-days startup check

`validateRetentionDays` in `apps/workers/src/lib/startup/validation.ts` is the check for six retention keys. `validateAdminSessionRetentionDays` in `apps/management-api/src/lib/startup/validation.ts` is that same check for `ADMIN_SESSION_RETENTION_DAYS` with fallback 30, category `Auth & Security`, and the default minimum 1. Blank or whitespace is valid and reports `Use Default (${fallback} days)`. Any other value goes through `validatePositiveNumberValue` with `isRequired` false, that minimum, and maximum 3650.

## Rows

R4, R5, R6

## Runs after

24

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/management-api/src/lib/startup/validation.ts
- apps/workers/src/lib/startup/validation.ts

## Tests

Add a describe for `validateRetentionDays` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. `validatePositiveNumberValue` is already imported in `startupValidation.ts`.

- `undefined`, `''`, and `'   '` with fallback 30 → `isSet` false, `isValid` true, `isRequired` false, message `Use Default (30 days)`, and the name and category arguments come back unchanged.
- `'10'` with fallback 30 and the default minimum → `isValid` true, `isSet` true, message `Valid number: 10 (1-3650)`.
- `'0'` → `isValid` false. The message is whatever `validatePositiveNumberValue` returns for minimum 1 and maximum 3650.
- `'3651'` → `isValid` false.
- `'31'` with minimum 32 → `isValid` false. `'32'` with minimum 32 → `isValid` true, message `Valid number: 32 (32-3650)`.

`apps/workers/src/lib/startup/validation.test.ts` and `apps/management-api/src/test/podverse-test-env-startup.test.ts` stay as they are. Both pass with the retention keys unset, which is the default branch.

No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add the function to `startupValidation.ts`. Use the private `StartupEnvValues` alias from plan 23. Keep the minimum and maximum private to this file. Do not export them.

```typescript
const RETENTION_DAYS_MIN = 1;
const RETENTION_DAYS_MAX = 3650;

export function validateRetentionDays(
  env: StartupEnvValues,
  key: string,
  category: string,
  fallback: number,
  min = RETENTION_DAYS_MIN
): ValidationResult {
  const value = env[key] ?? '';
  if (value.trim() === '') {
    return {
      name: key,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: `Use Default (${fallback} days)`,
      category,
    };
  }
  return validatePositiveNumberValue(value, key, category, false, min, RETENTION_DAYS_MAX);
}
```

2. Add the tests, then switch callers.

3. Workers: delete the local `validateRetentionDays`, `RETENTION_DAYS_MIN`, and `RETENTION_DAYS_MAX`. Import `validateRetentionDays` from `@podverse/helpers-config`. Leave every call, including the `STATS_TRACK_EVENT_RETENTION_DAYS` call that passes `STATS_TRACK_EVENT_RETENTION_DAYS_MIN`. Leave that minimum constant in the workers file. Remove `validatePositiveNumberValue` from the workers `@podverse/helpers` import when this was its only use.

4. Management API: replace `results.push(validateAdminSessionRetentionDays(env))` with `results.push(validateRetentionDays(env, 'ADMIN_SESSION_RETENTION_DAYS', 'Auth & Security', 30))`. Delete `validateAdminSessionRetentionDays`. Remove `validatePositiveNumberValue` from the management API `@podverse/helpers` import when this was its only use.

## Leave as it is

- The API's `STATS_TRACK_EVENT_RETENTION_DAYS` check. It uses `validateOptional` and does not apply the 1–3650 window.
- `validateAllTimeRecountWithinRetention` in the API.
- The fallback numbers and categories at each workers call.
