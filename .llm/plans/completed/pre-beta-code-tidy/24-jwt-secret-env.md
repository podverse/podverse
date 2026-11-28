**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the JWT secret startup check

`validateJwtSecret` in `apps/api/src/lib/startup/validation.ts` and `apps/management-api/src/lib/startup/validation.ts` is the same check. Both read `AUTH_JWT_SECRET`, both use `isValidUUID` from `@podverse/helpers`, and both use category `Auth & Security` and the same three messages. The API reads `process.env`. The management API reads the env argument.

## Why this cannot change behavior

The new function returns the result the local functions return for the same string. Callers pass `process.env.AUTH_JWT_SECRET` or `env.AUTH_JWT_SECRET` through unchanged. `isValidUUID` stays the helpers function (`uuidValidate` only; it does not require a version). Empty is missing. A whitespace-only string is set and invalid, because the current code uses `value || ''` and does not trim. No other auth check moves. The second-factor checks stay in each app.

## Rows

R4, R5, R6

## Runs after

23

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/api/src/lib/startup/validation.ts
- apps/management-api/src/lib/startup/validation.ts

## Tests

Add a describe for `validateJwtSecretValue` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. Pass name `AUTH_JWT_SECRET` and category `Auth & Security`.

- `undefined` and `''` → `isSet` false, `isValid` false, `isRequired` true, message `Missing - must be a valid UUID`.
- `'   '` → `isSet` true, `isValid` false, message `Invalid UUID format: "   "`.
- `'not-a-uuid'` → `isSet` true, `isValid` false, message `Invalid UUID format: "not-a-uuid"`.
- `'550e8400-e29b-41d4-a716-446655440000'` → `isSet` true, `isValid` true, `isRequired` true, message `Valid UUID`.

`apps/api/src/test/podverse-test-env-startup.test.ts` and `apps/management-api/src/test/podverse-test-env-startup.test.ts` stay as they are.

No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add `isValidUUID` to the existing `@podverse/helpers` value import in `startupValidation.ts`, next to `isValidServerEnv`.

2. Add:

```typescript
export function validateJwtSecretValue(
  value: string | undefined,
  varName: string,
  category: string
): ValidationResult {
  const jwtSecret = value || '';
  if (!jwtSecret) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing - must be a valid UUID',
      category,
    };
  }
  if (!isValidUUID(jwtSecret)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid UUID format: "${jwtSecret}"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid UUID',
    category,
  };
}
```

3. Add the tests, then switch callers.

- API: `results.push(validateJwtSecretValue(process.env.AUTH_JWT_SECRET, 'AUTH_JWT_SECRET', 'Auth & Security'))`.
- Management API: `results.push(validateJwtSecretValue(env.AUTH_JWT_SECRET, 'AUTH_JWT_SECRET', 'Auth & Security'))`.

4. Delete both local `validateJwtSecret` functions. Remove `isValidUUID` from each app file's `@podverse/helpers` import when this was its only use. Leave the comment block that sits above `validateSecondFactorMode` and `validateManagementSecondFactorMode`.

## Leave as it is

- `validateSecondFactorMode`, `validateSecondFactorKey`, `validateManagementSecondFactorMode`, and `validateManagementSecondFactorKey`. The management API skips them for `adminSessionPurge`, and that skip path is not the API's check.
- Signup mode and server env checks in the API and in `startupValidation.ts`. Their messages and required flags differ.
