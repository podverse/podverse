**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the exact true/false env check

`validateOptionalBoolean` in `apps/web/scripts/validate-env.ts` and `apps/management-web/scripts/validate-env.ts` is the same function. It reads `process.env`, treats only `''` as unset, accepts only the exact strings `true` and `false`, and uses the messages `Blank`, `Set`, and `Invalid value: "${value}" - must be "true" or "false"`. Both scripts call it for `ALLOW_LOCALHOST_PROXY` in category `Proxy Configuration`.

This is a different check from `validateBoolean` / `validateBooleanValue`, which trim, lowercase, and report `Set to true` or `Skipped`.

## Rows

R4, R5, R6

## Runs after

25

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/web/scripts/validate-env.ts
- apps/management-web/scripts/validate-env.ts

## Tests

Add a describe for `validateOptionalExactTrueFalse` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. Stub `process.env.ALLOW_LOCALHOST_PROXY` with `vi.stubEnv` (the file already calls `vi.unstubAllEnvs()` in `afterEach`).

- Unset and `''` → `isSet` false, `isValid` true, `isRequired` false, message `Blank`, name `ALLOW_LOCALHOST_PROXY`, category `Proxy Configuration`.
- `'true'` and `'false'` → `isSet` true, `isValid` true, message `Set`.
- `'TRUE'`, `' true'`, `'yes'`, and `'1'` → `isSet` true, `isValid` false, message `Invalid value: "<the raw value>" - must be "true" or "false"`.

No Playwright spec. The scripts have no unit test of their own. This describe is the characterization of the moved check.

## Release scratchpad

none

## Issue

none

## Steps

1. Add this function to `startupValidation.ts`. It reads `process.env`, matching `validateRequired` in the same file.

```typescript
/** Optional env flag. Unset is valid. Only the exact strings true and false are valid. */
export function validateOptionalExactTrueFalse(
  varName: string,
  category: string
): ValidationResult {
  const value = process.env[varName] ?? '';
  if (value === '') {
    return {
      name: varName,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Blank',
      category,
    };
  }
  if (value !== 'true' && value !== 'false') {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value}" - must be "true" or "false"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: 'Set',
    category,
  };
}
```

2. Add the tests, then in both scripts add `validateOptionalExactTrueFalse` to the existing `@podverse/helpers-config` import. Replace the `ALLOW_LOCALHOST_PROXY` push with `results.push(validateOptionalExactTrueFalse('ALLOW_LOCALHOST_PROXY', 'Proxy Configuration'))`. Delete the local `validateOptionalBoolean`.

## Leave as it is

- `validateBoolean` and `validateOptionalBooleanEnvToken` in `startupValidation.ts`.
- The local `displayValidationResults` in both scripts.
- The web script's `LOG_LEVEL` push. The management-web script does not have that push.
- Dotenv loading at the top of both scripts. It runs before `validateAllEnvironmentVariables`, so the new function sees the loaded env.
