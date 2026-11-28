**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the user-agent format check

`validateUserAgent` in `apps/api/src/lib/startup/validation.ts` and `apps/management-api/src/lib/startup/validation.ts`, and `validateUserAgentEffective` in `apps/workers/src/lib/startup/validation.ts`, apply one rule: trim, require `BrandName Bot Environment/AppName/Version` via `/^[^/]+\/[^/]+\/[^/]+$/`, and require the first segment to contain `bot` in any letter case. The messages match. The category is `Auth & Security` on the API and the management API, and `Config` on workers. The API reads `process.env`. The other two read the env argument, which `getRequiredEnvKeys` and `getRequiredEnvKeysForCommand` depend on.

## Rows

R4, R5, R6

## Runs after

21

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/api/src/lib/startup/validation.ts
- apps/management-api/src/lib/startup/validation.ts
- apps/workers/src/lib/startup/validation.ts

## Tests

Add a describe for `validateUserAgentFormat` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. Pass name `USER_AGENT` and a category, and assert the category and name come back unchanged.

- `undefined`, `''`, and `'   '` → `isSet` false, `isValid` false, `isRequired` true, `message` `Missing (required)`.
- `'Example Bot/API/5'` and `'example bot/API/5'` → `isSet` true, `isValid` true, `isRequired` true, `message` `Valid format`.
- `'Example/API/5'` → `isValid` false, `message` `Missing "Bot" in first part: "Example/API/5"`.
- `'Example Bot/API'` → `isValid` false, `message` `Invalid format: "Example Bot/API" - must follow format: BrandName Bot Environment/AppName/Version`.
- `'  Example Bot/API/5  '` → valid, because the value is trimmed before the pattern.

`apps/workers/src/lib/startup/validation.test.ts` already requires `USER_AGENT: 'Example Bot test/Workers/5'` for a passing startup. Leave that fixture. `apps/api/src/test/podverse-test-env-startup.test.ts` and `apps/management-api/src/test/podverse-test-env-startup.test.ts` stay as they are.

No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add `validateUserAgentFormat` to `packages/helpers-config/src/startupValidation.ts`. Use the `USER_AGENT_PATTERN` already in that file. Do not add a second regex.

```typescript
export function validateUserAgentFormat(
  value: string | undefined,
  varName: string,
  category: string
): ValidationResult {
  const raw = (value ?? '').trim();
  if (raw === '') {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing (required)',
      category,
    };
  }
  if (!USER_AGENT_PATTERN.test(raw)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid format: "${raw}" - must follow format: BrandName Bot Environment/AppName/Version`,
      category,
    };
  }
  const firstPart = raw.split('/')[0];
  if (firstPart && !firstPart.toLowerCase().includes('bot')) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Missing "Bot" in first part: "${raw}"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid format',
    category,
  };
}
```

2. Add the tests, then switch the three call sites. Import `validateUserAgentFormat` from `@podverse/helpers-config`.

- API, inside `validateAllEnvironmentVariables`: `results.push(validateUserAgentFormat(process.env.USER_AGENT, 'USER_AGENT', 'Auth & Security'))`.
- Management API: `results.push(validateUserAgentFormat(env.USER_AGENT, 'USER_AGENT', 'Auth & Security'))`.
- Workers, inside `validateBase`: `results.push(validateUserAgentFormat(env.USER_AGENT, 'USER_AGENT', 'Config'))`.

3. Delete `validateUserAgent`, `validateUserAgentEffective`, and each app-local `USER_AGENT_PATTERN`.

## Leave as it is

- `validateProxyUserAgent` in `packages/helpers-config/src/startupValidation.ts`. Its missing message is `Missing - must follow format: BrandName Bot Environment/AppName/Version`, and the web sidecar calls it for proxy user-agent keys. Leave that function body as it is.
- The injected-env wrappers `validateRequired`, `validateOptional`, `validateBoolean`, and `validateOptionalAbsoluteHttpUrlIfSet` in the management API and workers. They read the env argument so key lists can be built for an env other than `process.env`.
