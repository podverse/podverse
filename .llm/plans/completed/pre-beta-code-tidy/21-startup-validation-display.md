**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# Call the shared startup validation display from the management API

`displayValidationResults` in `packages/helpers-config/src/startupValidation.ts` is the printer workers and both web sidecars already call. `apps/management-api/src/lib/startup/validation.ts` defines a local function of the same name with the same lines: category groups sorted by name, `✓` / `✗`, `(optional)` only when `isRequired` is false, failures on `console.error`, unset optionals on `console.warn`, and the same summary and skipped list. Delete the local function and import the shared one.

## Rows

R4, R5, R6

## Runs after

20

## Files

- packages/helpers-config/src/startupValidation.test.ts
- apps/management-api/src/lib/startup/validation.ts

## Tests

Add one describe in `packages/helpers-config/src/startupValidation.test.ts` for `displayValidationResults` before deleting the local function. Spy on `console.log`, `console.warn`, and `console.error` with empty implementations, and restore the spies after the describe.

First call. `summary` is `{ total: 4, passed: 1, failed: 2, requiredMissing: 1, skipped: 1, defaultsUsed: 0, results }` with `results` in this order:

- `{ name: 'B', isSet: false, isValid: true, isRequired: false, message: 'Skipped', category: 'Alpha' }`
- `{ name: 'C', isSet: true, isValid: true, isRequired: false, message: 'Set', category: 'Alpha' }`
- `{ name: 'D', isSet: true, isValid: false, isRequired: false, message: 'Invalid value: "x"', category: 'Alpha' }`
- `{ name: 'A', isSet: false, isValid: false, isRequired: true, message: 'Missing or empty', category: 'Zebra' }`

Assert these calls, and no others, in order:

- `console.log('=== Environment Variable Validation ===')`
- `console.log('[Alpha]')`
- `console.warn('  ✓ B (optional) - Skipped')`
- `console.log('  ✓ C (optional) - Set')`
- `console.error('  ✗ D (optional) - Invalid value: "x"')`
- `console.log('[Zebra]')`
- `console.error('  ✗ A - Missing or empty')`
- `console.log('=== Validation Summary ===')`
- `console.log('Total: 4')`
- `console.log('Passed: 1')`
- `console.log('Skipped: 1')`
- `console.log('Failed: 2')`
- `console.log('Required Missing: 1')`
- `console.error('The following environment variables failed validation:')`
- `console.error('  - D (optional): Invalid value: "x"')`
- `console.error('  - A (required): Missing or empty')`
- `console.log('Skipped optional variables (not set):')`
- `console.log('  - B')`

Second call. One result `{ name: 'C', isSet: true, isValid: true, isRequired: false, message: 'Use Default (false)', category: 'General' }` and `summary` `{ total: 1, passed: 1, failed: 0, requiredMissing: 0, skipped: 0, defaultsUsed: 1, results: [that result] }`. The passed line is `Passed: 1 (1 using defaults)`. There is no failure header and no skipped-list header.

`apps/management-api/src/test/podverse-test-env-startup.test.ts` and `apps/management-api/src/lib/startup/exitCodes.test.ts` stay as they are.

No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add the display tests above. The function under test is the one already exported from `startupValidation.ts`. Do not change that function.

2. In `apps/management-api/src/lib/startup/validation.ts`, add `displayValidationResults` to the existing `@podverse/helpers-config` value import (it already imports `displayValidationResultsSilent`). Delete the local `const displayValidationResults` (anchor: the comment `Displays validation results in a formatted table`). The call in `validateStartupRequirements` stays `displayValidationResults(summary)`.

## Leave as it is

- `displayValidationResults` in `packages/helpers-config/src/startupValidation.ts`. Its lines are the contract.
- The API's local `displayValidationResults`. It logs through `loggerService` and adds `(required when signup mode uses email flows)` and `(required when ACCOUNT_SIGNUP_MODE=user_signup_email)`.
- The local `displayValidationResults` in `apps/web/scripts/validate-env.ts` and `apps/management-web/scripts/validate-env.ts`. Those printers start headers with a newline and, when `requiredMissing > 0`, print the build-aborted lines.
- `displayValidationResultsSilent` and `isPodverseStartupValidationSilent`.
