**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# Share the Prometheus OpenTelemetry env block

When `PROMETHEUS_ENABLED` is the exact string `true`, the API, the management API, and both web `validate-env.ts` scripts require `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME`, and they check `OTEL_RESOURCE_ATTRIBUTES` with `validateOptionalValue` and unset message `Skipped`. Otherwise those three use `validateOptionalValue` with unset message `Skipped (extensions disabled)`. `PROMETHEUS_ENABLED` is always `validateOptionalValue` with unset message `Blank/false: disabled; true: enable sidecar — set OTEL_* when true`. A non-empty value, including `true`, reports message `Set`. The management API reads the env argument. The others read `process.env`.

Workers `validateExtensions` is a different contract: a long-running command changes the messages, and the Prometheus message on that path adds `(long-running Deployments only)`.

## Rows

R4, R5, R6

## Runs after

26

## Files

- packages/helpers-config/src/startupValidation.ts
- packages/helpers-config/src/startupValidation.test.ts
- apps/api/src/lib/startup/validation.ts
- apps/management-api/src/lib/startup/validation.ts
- apps/web/scripts/validate-env.ts
- apps/management-web/scripts/validate-env.ts

## Tests

Add a describe for `validatePrometheusOtelEnv` in `packages/helpers-config/src/startupValidation.test.ts` before switching callers. Compare key results to `validateRequiredValue` and `validateOptionalValue` from `@podverse/helpers` so the messages stay those helpers' messages.

- `{}`, `{ PROMETHEUS_ENABLED: '' }`, `{ PROMETHEUS_ENABLED: 'TRUE' }`, and `{ PROMETHEUS_ENABLED: 'true ' }` → four results. The three OpenTelemetry results equal `validateOptionalValue(env[name], name, 'Extensions / OpenTelemetry', 'Skipped (extensions disabled)')` for `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`, then `OTEL_RESOURCE_ATTRIBUTES`. The fourth equals `validateOptionalValue(env.PROMETHEUS_ENABLED, 'PROMETHEUS_ENABLED', 'Extensions / Prometheus', 'Blank/false: disabled; true: enable sidecar — set OTEL_* when true')`. None of the OpenTelemetry results are required.
- `{ PROMETHEUS_ENABLED: 'true' }` → `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME` equal `validateRequiredValue(undefined, name, 'Extensions / OpenTelemetry')`. `OTEL_RESOURCE_ATTRIBUTES` equals `validateOptionalValue(undefined, 'OTEL_RESOURCE_ATTRIBUTES', 'Extensions / OpenTelemetry', 'Skipped')`. The Prometheus result equals `validateOptionalValue('true', 'PROMETHEUS_ENABLED', 'Extensions / Prometheus', 'Blank/false: disabled; true: enable sidecar — set OTEL_* when true')`, so `isSet` is true and the message is `Set`.
- `{ PROMETHEUS_ENABLED: 'true', OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_SERVICE_NAME: 'web' }` → the endpoint and service-name results are valid and equal `validateRequiredValue` for those raw values. Resource attributes stay the optional `Skipped` result.

`apps/api/src/test/podverse-test-env-startup.test.ts` and `apps/management-api/src/test/podverse-test-env-startup.test.ts` stay as they are.

No Playwright spec.

## Release scratchpad

none

## Issue

none

## Steps

1. Add `validatePrometheusOtelEnv` to `startupValidation.ts`. Use the private `StartupEnvValues` alias. The enabled check is `env.PROMETHEUS_ENABLED === 'true'` with no trim.

```typescript
const PROMETHEUS_ENABLED_MESSAGE =
  'Blank/false: disabled; true: enable sidecar — set OTEL_* when true';
const OTEL_CATEGORY = 'Extensions / OpenTelemetry';
const PROMETHEUS_CATEGORY = 'Extensions / Prometheus';

export function validatePrometheusOtelEnv(env: StartupEnvValues): ValidationResult[] {
  const results: ValidationResult[] = [];
  if (env.PROMETHEUS_ENABLED === 'true') {
    results.push(
      validateRequiredValue(env.OTEL_EXPORTER_OTLP_ENDPOINT, 'OTEL_EXPORTER_OTLP_ENDPOINT', OTEL_CATEGORY)
    );
    results.push(validateRequiredValue(env.OTEL_SERVICE_NAME, 'OTEL_SERVICE_NAME', OTEL_CATEGORY));
    results.push(
      validateOptionalValue(
        env.OTEL_RESOURCE_ATTRIBUTES,
        'OTEL_RESOURCE_ATTRIBUTES',
        OTEL_CATEGORY,
        'Skipped'
      )
    );
  } else {
    results.push(
      validateOptionalValue(
        env.OTEL_EXPORTER_OTLP_ENDPOINT,
        'OTEL_EXPORTER_OTLP_ENDPOINT',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
    results.push(
      validateOptionalValue(
        env.OTEL_SERVICE_NAME,
        'OTEL_SERVICE_NAME',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
    results.push(
      validateOptionalValue(
        env.OTEL_RESOURCE_ATTRIBUTES,
        'OTEL_RESOURCE_ATTRIBUTES',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
  }
  results.push(
    validateOptionalValue(
      env.PROMETHEUS_ENABLED,
      'PROMETHEUS_ENABLED',
      PROMETHEUS_CATEGORY,
      PROMETHEUS_ENABLED_MESSAGE
    )
  );
  return results;
}
```

2. Add the tests, then replace each local block. The anchor in each file is `const metricsExtensionEnabled`. Keep the comment above that anchor. Delete from that `const` through the `PROMETHEUS_ENABLED` push, and push the helper's array instead.

- API, inside `validateAllEnvironmentVariables`: `results.push(...validatePrometheusOtelEnv(process.env))`. Leave the `buildObservabilityValidationResults(process.env)` push above the comment.
- Management API: `results.push(...validatePrometheusOtelEnv(env))`. Leave `buildObservabilityValidationResults(env)` above the comment.
- Both scripts: `results.push(...validatePrometheusOtelEnv(process.env))`. Leave `buildObservabilityValidationResults(process.env)` and, on web only, the `LOG_LEVEL` push.

Import `validatePrometheusOtelEnv` from `@podverse/helpers-config` on the existing value import.

## Leave as it is

- `validateExtensions` and `validateObservability` in `apps/workers/src/lib/startup/validation.ts`.
- `buildObservabilityValidationResults` from `@podverse/observability/config`.
- The order of sections in each `validateAllEnvironmentVariables`. This block stays where it is, after observability and at the end of the variable list (the summary return from plan 20 stays after it).
