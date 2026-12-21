# Clean console.log, console.info, and console.debug

`no-console` is already `warn`, and lint uses `--max-warnings 0`, so `console.log`, `console.info`, and `console.debug` already fail in trees ESLint checks. `console.warn` and `console.error` stay allowed. Do not change that allowlist. Do not add a new rule.

Switch the calls below to the repo logger, or to `console.warn` / `console.error` when the call is an intentional diagnostic. This list is a Dec 12, 2026 source scan of `apps/**/src` and `packages/**/src`. Re-scan before editing, and skip a file ESLint does not check.

- `packages/helpers-config/src/startupValidation.ts` (11)
- `packages/runtime-config-sidecar/src/runtimeConfigSidecar.ts` (3)
- `apps/management-api/src/lib/startup/validation.ts` (2)
- `apps/workers/src/lib/startup/validation.ts` (2)
- `packages/external-services-firebase/src/factory.ts` (2)
- `packages/external-services-strike/src/strikeAdapter.ts` (2)
- `apps/management-web/src/config/runtime-config-store.ts`
- `apps/mobile/src/lib/perf/perfSpans.ts`
- `apps/mobile/src/migration/v4/readV4DownloadState.ts`
- `apps/mobile/src/migration/v4/readV4LocalState.ts`
- `apps/web/src/config/runtime-config-store.ts`
- `packages/external-services-apple-app-store/src/verifyNotification.ts`
- `packages/external-services-google-play/src/googlePlayAdapter.ts`
- `packages/external-services-paypal/src/payPalAdapter.ts`

## Verify

**Podverse Root**

```bash
npm run lint
```
