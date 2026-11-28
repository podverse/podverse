**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the bucket provider env prefix

`validateObjectStorageBucket` in `apps/management-api/src/lib/startup/validation.ts` and the prefix of `validateImageShrink` in `apps/workers/src/lib/startup/validation.ts` (through `validateBucketForcePathStyle`) check `BUCKET_PROVIDER` and, when it is set, the same keys in the same order. The category is `Object Storage` on the management API and `Image Shrink` on workers. Workers then append image-shrink keys. A blank provider returns one result and does not require those later keys.

`@podverse/helpers-config` must not import `@podverse/external-services-object-storage`. Callers pass `isBucketProvider` and `SUPPORTED_BUCKET_PROVIDERS.join(', ')`.

## Rows

R4, R5, R6

## Runs after

22

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/management-api/src/lib/startup/validation.ts
- apps/workers/src/lib/startup/validation.ts

## Tests

Add a describe for `validateBucketStorageEnv` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. Use a local predicate, not the object-storage package:

```typescript
const isProvider = (value: string): boolean =>
  value === 'aws-s3' || value === 'garage' || value === 's3-compatible';
const supported = 'digitalocean, aws-s3, backblaze-b2, garage, s3-compatible';
```

Assert every result's `category` is the category argument.

- `{}` and `{ BUCKET_PROVIDER: '' }` → exactly one result, equal to `validateOptionalValue(env.BUCKET_PROVIDER, 'BUCKET_PROVIDER', category, 'Disabled - BUCKET_PROVIDER not set')`. That message is `Disabled - BUCKET_PROVIDER not set`, `isSet` false, `isValid` true, `isRequired` false.
- `{ BUCKET_PROVIDER: '   ' }` → exactly one result, equal to `validateOptionalValue('   ', 'BUCKET_PROVIDER', category, 'Disabled - BUCKET_PROVIDER not set')`. The trim only chooses this branch. The raw value is non-empty, so the message is `Set` and `isSet` is true. There are still no bucket-key results.
- `{ BUCKET_PROVIDER: 'nope' }` → names in order: `BUCKET_PROVIDER`, `BUCKET_ACCESS_KEY`, `BUCKET_SECRET_KEY`, `BUCKET_REGION`, `BUCKET_NAME`, `BUCKET_CDN_BASE_URL`, `BUCKET_FORCE_PATH_STYLE`. The provider message is `Invalid value: "nope" (expected one of: digitalocean, aws-s3, backblaze-b2, garage, s3-compatible)`, `isRequired` true, `isSet` true. Each missing key equals `validateRequiredValue(undefined, name, category)` from `@podverse/helpers`. There is no `BUCKET_ENDPOINT` result. The last result is the force-path default below.
- `{ BUCKET_PROVIDER: 'garage' }` and `{ BUCKET_PROVIDER: 's3-compatible' }` → provider message `Set`. The five required keys follow. Then two `BUCKET_ENDPOINT` results: `validateRequiredValue(undefined, 'BUCKET_ENDPOINT', category)`, then `validateAbsoluteHttpUrlValue(undefined, 'BUCKET_ENDPOINT', category, { notSetMessage: 'Skipped', required: false })`. Then the force-path default.
- `{ BUCKET_PROVIDER: 'aws-s3' }` → the endpoint pair is `validateOptionalValue(undefined, 'BUCKET_ENDPOINT', category, 'Optional override for S3 API base URL (see docs/image-shrinking/BUCKET-PROVIDERS.md)')`, then the same absolute-URL result as garage. Then the force-path default.
- Force path, with provider `aws-s3`: unset or `''` → `isSet` false, `isValid` true, `isRequired` false, message `Use Default (provider-specific)`. `'true'` → message `Set (true)`. `'false'` → `Set (false)`. `'TRUE'` and `' yes '` → `isValid` false, message `Invalid value: "TRUE" (expected true, false, or unset)` or `Invalid value: "yes" (expected true, false, or unset)` after trim.

In `apps/workers/src/lib/startup/validation.test.ts`, add one case in a describe that mocks `console.log`, `console.warn`, and `console.error` the way the other describes in that file do. Call `installEnv(startupEnv())`, then `expectStartupSucceeds('imageShrinkRunConsumer')`. That env has no `BUCKET_PROVIDER`. Image shrink stays off, so `IMAGE_SHRINK_BATCH_SIZE` and the other image-shrink keys stay unrequired. The command's other categories are base, ORM, and the message queue, which `startupEnv()` already satisfies.

`apps/management-api/src/test/podverse-test-env-startup.test.ts` already passes the bucket-off profile and the fake-aws profile (`BUCKET_PROVIDER` `aws-s3` without `BUCKET_ENDPOINT`). Leave that file as it is. `apps/workers/src/lib/startup/k8sEnvContract.test.ts` stays as it is. It calls `getRequiredEnvKeysForCommand`, which reads these results.

No Playwright spec. Do not add a devDependency on `@podverse/external-services-object-storage`.

## Release scratchpad

none

## Issue

none

## Steps

1. Add this private alias once in `startupValidation.ts`. Later plans in this set use it. Do not export it.

```typescript
type StartupEnvValues = { [key: string]: string | undefined };
```

2. Add `validateBucketForcePathStyleValue` first, unexported, then `validateBucketStorageEnv`. The storage function calls `validateRequiredValue`, `validateOptionalValue`, and `validateAbsoluteHttpUrlValue`, which this file already imports from `@podverse/helpers`.

```typescript
function validateBucketForcePathStyleValue(
  value: string | undefined,
  category: string
): ValidationResult {
  const raw = (value ?? '').trim();
  if (raw === '') {
    return {
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Use Default (provider-specific)',
      category,
    };
  }
  if (raw === 'true' || raw === 'false') {
    return {
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: true,
      isRequired: false,
      message: `Set (${raw})`,
      category,
    };
  }
  return {
    name: 'BUCKET_FORCE_PATH_STYLE',
    isSet: true,
    isValid: false,
    isRequired: false,
    message: `Invalid value: "${raw}" (expected true, false, or unset)`,
    category,
  };
}
```

```typescript
const BUCKET_ENDPOINT_OPTIONAL_MESSAGE =
  'Optional override for S3 API base URL (see docs/image-shrinking/BUCKET-PROVIDERS.md)';

export function validateBucketStorageEnv(
  env: StartupEnvValues,
  category: string,
  isProvider: (value: string) => boolean,
  supportedProviderList: string
): ValidationResult[] {
  const results: ValidationResult[] = [];
  const bucketProvider = env.BUCKET_PROVIDER?.trim() ?? '';
  if (bucketProvider === '') {
    results.push(
      validateOptionalValue(
        env.BUCKET_PROVIDER,
        'BUCKET_PROVIDER',
        category,
        'Disabled - BUCKET_PROVIDER not set'
      )
    );
    return results;
  }

  const providerValid = isProvider(bucketProvider);
  results.push({
    name: 'BUCKET_PROVIDER',
    isSet: true,
    isValid: providerValid,
    isRequired: true,
    message: providerValid
      ? 'Set'
      : `Invalid value: "${bucketProvider}" (expected one of: ${supportedProviderList})`,
    category,
  });

  results.push(validateRequiredValue(env.BUCKET_ACCESS_KEY, 'BUCKET_ACCESS_KEY', category));
  results.push(validateRequiredValue(env.BUCKET_SECRET_KEY, 'BUCKET_SECRET_KEY', category));
  results.push(validateRequiredValue(env.BUCKET_REGION, 'BUCKET_REGION', category));
  results.push(validateRequiredValue(env.BUCKET_NAME, 'BUCKET_NAME', category));
  results.push(validateRequiredValue(env.BUCKET_CDN_BASE_URL, 'BUCKET_CDN_BASE_URL', category));

  if (providerValid) {
    if (bucketProvider === 'garage' || bucketProvider === 's3-compatible') {
      results.push(validateRequiredValue(env.BUCKET_ENDPOINT, 'BUCKET_ENDPOINT', category));
    } else {
      results.push(
        validateOptionalValue(
          env.BUCKET_ENDPOINT,
          'BUCKET_ENDPOINT',
          category,
          BUCKET_ENDPOINT_OPTIONAL_MESSAGE
        )
      );
    }
    results.push(
      validateAbsoluteHttpUrlValue(env.BUCKET_ENDPOINT, 'BUCKET_ENDPOINT', category, {
        notSetMessage: 'Skipped',
        required: false,
      })
    );
  }

  results.push(validateBucketForcePathStyleValue(env.BUCKET_FORCE_PATH_STYLE, category));
  return results;
}
```

`validateBucketForcePathStyleValue` stays unexported. On the blank branch, pass `env.BUCKET_PROVIDER` into `validateOptionalValue`. The trim decides the branch. The raw value decides `isSet` and the message.

3. Add the tests, then switch callers.

4. `validateObjectStorageBucket` becomes:

```typescript
function validateObjectStorageBucket(env: StartupEnv): ValidationResult[] {
  return validateBucketStorageEnv(
    env,
    OBJECT_STORAGE_CATEGORY,
    isBucketProvider,
    SUPPORTED_BUCKET_PROVIDERS.join(', ')
  );
}
```

Delete `validateManagementBucketForcePathStyle`. Keep the comment above `validateObjectStorageBucket`. Keep the `results.push(...validateObjectStorageBucket(env))` call.

5. In `validateImageShrink`, replace the prefix through `results.push(validateBucketForcePathStyle(env))` with:

```typescript
function validateImageShrink(env: StartupEnv): ValidationResult[] {
  const results: ValidationResult[] = [
    ...validateBucketStorageEnv(
      env,
      'Image Shrink',
      isBucketProvider,
      SUPPORTED_BUCKET_PROVIDERS.join(', ')
    ),
  ];
  if ((env.BUCKET_PROVIDER?.trim() ?? '') === '') {
    return results;
  }
  // IMAGE_SHRINK_WIDTH_PX block onward stays, pushing onto this results array
}
```

Delete `validateBucketForcePathStyle`. Do not edit any statement from the `IMAGE_SHRINK_WIDTH_PX` block through the end of `validateImageShrink`. Workers keep importing `isBucketProvider` from `@podverse/external-services-object-storage` and `SUPPORTED_BUCKET_PROVIDERS` from `@workers/config/index.js`. The management API keeps its import from `@podverse/external-services-object-storage`.

## Leave as it is

- Image-shrink width, format, quality, batch, and recheck checks. They exist only on workers.
- `packages/external-services-object-storage`.
- `apps/workers/src/config/index.ts`.
