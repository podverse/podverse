**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R28, R29, R30

## Runs after

none

## Files

- packages/runtime-config-sidecar/package.json
- packages/runtime-config-sidecar/tsconfig.json
- packages/runtime-config-sidecar/src/index.ts
- packages/runtime-config-sidecar/src/runtimeConfigSidecar.ts
- packages/runtime-config-sidecar/src/runtimeConfigSidecar.test.ts
- apps/web/sidecar/package.json
- apps/web/sidecar/src/server.ts
- apps/management-web/sidecar/package.json
- apps/management-web/sidecar/src/server.ts
- package.json
- package-lock.json

## Tests

Unit tests in `packages/runtime-config-sidecar/src/runtimeConfigSidecar.test.ts` (Vitest, `npm run test -w @podverse/runtime-config-sidecar`, picked up by root `test:unit` because the new package has a `test` script). Write that file before editing either `server.ts`. No Playwright spec and no Maestro flow: the Next apps' routes and pages stay as they are. The sidecar `test` scripts stay `exit 0`.

## Release scratchpad

none

## Issue

none

## What this change is

`apps/web/sidecar/src/server.ts` and `apps/management-web/sidecar/src/server.ts` each start a runtime-config process. The env key lists and `validateOne` are different contracts and stay in each file. These functions are the same contract, confirmed by reading both files: `validatePort`, `validateIntegrationsWebAnalytics`, the `NEXT_PUBLIC_CUSTOM_THEMES_URL` branch inside `validateOne`, `buildSummary`, `normalizeEnvValue`, `buildRuntimeConfig`, `getPort`, `sendJson`, the `http.createServer` callback, the startup `console` / `displayValidationResults` / `process.exit(1)` block, and `server.listen(port, '0.0.0.0', ...)`.

Move that shell into `@podverse/runtime-config-sidecar`. Both sidecars call it. A bug in the HTTP status lines, the summary counts, or the startup exit would otherwise be fixed twice.

Do not put this in `@podverse/helpers-config`. That package is outside this plan. Do not add a second copy under `extensions/`.

## Package

`packages/*` is already a workspace. Do not edit the `workspaces` array.

`packages/runtime-config-sidecar/package.json`:

```json
{
  "name": "@podverse/runtime-config-sidecar",
  "version": "5.6.0",
  "private": true,
  "type": "module",
  "description": "Shared HTTP shell for the web and management-web runtime-config sidecars",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": [
    "dist/**/*"
  ],
  "scripts": {
    "build": "npm run lint && tsc",
    "build:prod": "tsc",
    "build:watch": "tsc --build --watch --preserveWatchOutput",
    "lint": "eslint ./src --max-warnings 0",
    "lint:fix": "eslint ./src --fix",
    "clean": "rm -rf dist",
    "type-check": "tsc --noEmit",
    "test": "vitest run"
  },
  "license": "AGPL-3.0",
  "dependencies": {
    "@podverse/helpers-config": "*",
    "@podverse/integrations-web": "*"
  },
  "devDependencies": {
    "@types/node": "^24.12.0",
    "typescript": "^5.9.2",
    "vitest": "^5.1.1"
  }
}
```

No `vitest.config.ts`. `packages/helpers-config` runs Vitest the same way.

`packages/runtime-config-sidecar/tsconfig.json` matches `packages/helpers-config/tsconfig.json`: extends `../../tsconfig.base.json`, `outDir` `./dist`, `rootDir` `./src`, `include` `src/**/*`.

`src/index.ts` is the package barrel. Named exports only, from `./runtimeConfigSidecar.js`. Export the functions listed below and the `SidecarRuntimeConfig` type.

Relative imports inside the package use the `.js` specifier. Import types on their own line. No `any`. No type assertions.

`src/runtimeConfigSidecar.ts` starts with `/* eslint-disable no-console */` because the startup and listen logs use `console`.

Dependencies of the module:

- `node:http` (`IncomingMessage`, `ServerResponse`, `Server`)
- type `ValidationResult` and `ValidationSummary` from `@podverse/helpers-config` (it re-exports them)
- values `displayValidationResults`, `displayValidationResultsSilent`, `isAllowedCustomThemesUrl`, `isPodverseStartupValidationSilent` from `@podverse/helpers-config`
- `buildIntegrationsWebConfigFromEnv`, `validateIntegrationsWebConfigFromEnv` from `@podverse/integrations-web/config`

### `SidecarRuntimeConfig`

```ts
export type SidecarRuntimeConfig = {
  env: Record<string, string | undefined>;
  integrations: ReturnType<typeof buildIntegrationsWebConfigFromEnv>;
};
```

### `validateSidecarListenPort`

Copy `validatePort` from `apps/web/sidecar/src/server.ts`. Same name in the result (`PORT`), same category (`Server`), same messages: `Missing`, ``Invalid value: "${value}" - must be a positive integer``, ``Set to ${value}``. The empty check trims. The success message uses the raw `value`, not the trimmed string. `Number.parseInt(value, 10)`.

### `validateCloudflareWebAnalyticsRow`

Copy `validateIntegrationsWebAnalytics` from the web sidecar. Same result names, `isSet` rules, messages, and category `Integrations / Cloudflare Web Analytics`. Disabled (enabled is not the string `true`) returns the `CLOUDFLARE_WEB_ANALYTICS_ENABLED` row with `isSet: false`, `isValid: true`, `isRequired: false`, message `Disabled (default)`. Enabled and valid returns the `CLOUDFLARE_WEB_ANALYTICS_TOKEN` row with message `Set`. The `catch` row uses `error.message` when `error instanceof Error`, otherwise the string `CLOUDFLARE_WEB_ANALYTICS_TOKEN is required when CLOUDFLARE_WEB_ANALYTICS_ENABLED=true`.

### `validateOptionalCustomThemesUrl(key: string, category: string)`

Copy the `NEXT_PUBLIC_CUSTOM_THEMES_URL` branch from web `validateOne`. Blank after trim: `isSet: false`, `isValid: true`, `isRequired: false`, message `Blank`, `category` is the argument. Invalid URL message is exactly ``Invalid value: "${value}" - must be https:// or local http://localhost/... URL``. Valid message is ``Set to ${value}``. Use `isAllowedCustomThemesUrl`. Read `process.env[key]`.

### `buildSidecarValidationSummary(results: ValidationResult[])`

Copy `buildSummary`. `passed` is `isValid && isSet`. `failed` is `!isValid`. `requiredMissing` is `isRequired && !isValid`. `skipped` is `!isRequired && !isSet`. `defaultsUsed` is `isValid && isSet && (message.includes('Use Default') || message === 'Blank')`. Return the same `results` array on the object.

### `buildSidecarRuntimeConfig(keys: readonly string[])`

Copy `buildRuntimeConfig` and its `normalizeEnvValue`. `''` becomes `undefined`. Any other string, including whitespace, is kept. Missing env is `undefined`. `integrations` is `buildIntegrationsWebConfigFromEnv(process.env)`.

### `readSidecarListenPort(): number`

Copy `getPort`. Missing `PORT` throws `new Error('Missing PORT for runtime config sidecar.')`. A value that is not a finite integer greater than 0 throws `new Error('Invalid PORT for runtime config sidecar.')`.

### `sendSidecarJson`

Copy `sendJson`. Headers `Content-Type: application/json` and `Cache-Control: no-store`. Body `JSON.stringify(payload)`.

### `handleSidecarRequest`

Parameters are `http.IncomingMessage`, `http.ServerResponse`, and this options object:

- `healthMessage: string`
- `loadConfig: () => SidecarRuntimeConfig`
- `missingRequiredKeys: (runtimeConfig: SidecarRuntimeConfig) => string[]`

Body, unchanged aside from those three parameters:

- `new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)`
- method other than `GET`: `writeHead(405, { 'Cache-Control': 'no-store' })`, `end('Method Not Allowed')`
- pathname `'/'` or `''`: JSON 200 `{ status: 'ok', message: healthMessage }`
- pathname other than `/runtime-config`: `writeHead(404, { 'Cache-Control': 'no-store' })`, `end('Not Found')`
- otherwise `loadConfig()`, then `missingRequiredKeys`. If the array length is greater than 0, JSON 500 `{ error: 'Missing required runtime config values.', missingKeys }`. Else JSON 200 of the config object.

### `runSidecarStartupValidation(results: ValidationResult[])`

Copy the block that today sits between `buildValidationResults` and `http.createServer` in the web sidecar. Build the summary with `buildSidecarValidationSummary`. Keep these strings exact:

- `Running startup validation...` only when `isPodverseStartupValidationSilent()` is false
- `displayValidationResultsSilent` when silent, otherwise `displayValidationResults`
- on `requiredMissing > 0`, `console.error` of ``FATAL: ${summary.requiredMissing} required environment variable(s) are missing or invalid. Please check the validation output above for details.`` then `process.exit(1)`
- `Startup validation completed successfully` only when not silent and the process did not exit

Do not listen inside this function. The caller continues after it returns.

### `listenSidecar(server: http.Server)`

```ts
export function listenSidecar(server: http.Server): void {
  const port = readSidecarListenPort();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Runtime config sidecar listening on ${port}.`);
  });
}
```

## Tests to write first

`runtimeConfigSidecar.test.ts`. Save and restore `process.env` keys the test sets (`PORT`, `PODVERSE_STARTUP_VALIDATION_SILENT`, `CLOUDFLARE_WEB_ANALYTICS_ENABLED`, `CLOUDFLARE_WEB_ANALYTICS_TOKEN`, and any keys passed to `buildSidecarRuntimeConfig`).

`validateSidecarListenPort`:

- unset `PORT`: `isSet` false, `isValid` false, `isRequired` true, message `Missing`, category `Server`, name `PORT`
- `PORT` of `   ` (spaces): same missing row (`trim` is empty)
- `PORT` of `0`: `isSet` true, `isValid` false, message `Invalid value: "0" - must be a positive integer`
- `PORT` of `3000`: `isSet` true, `isValid` true, message `Set to 3000`

`buildSidecarValidationSummary` with one array that contains a valid set row (`passed`), an invalid required row (`failed` and `requiredMissing`), an optional unset row (`skipped`), a valid set row whose message is `Blank` (`defaultsUsed`), a valid set row whose message is `Use Default (disabled)` (`defaultsUsed`), and a valid set row whose message is `Set to 1` (not `defaultsUsed`). Expect the numeric fields and that `summary.results` is the same array.

`buildSidecarRuntimeConfig(['A', 'B'])` with `A` set to `''`, `B` set to ` x `, and no other keys: `env.A` is `undefined`, `env.B` is ` x `. `integrations.cloudflare.webAnalytics` is an object.

`readSidecarListenPort`: unset `PORT` throws `Missing PORT for runtime config sidecar.` `PORT` of `nope` throws `Invalid PORT for runtime config sidecar.`

`validateOptionalCustomThemesUrl('NEXT_PUBLIC_CUSTOM_THEMES_URL', 'Themes')`:

- value `   `: message `Blank`, `isValid` true, `isSet` false, category `Themes`
- value `http://example.com/themes.json`: message `Invalid value: "http://example.com/themes.json" - must be https:// or local http://localhost/... URL`
- value `https://example.com/themes.json`: message `Set to https://example.com/themes.json`, `isValid` true

`validateCloudflareWebAnalyticsRow` calls the real `validateIntegrationsWebConfigFromEnv`. Do not mock it.

- enabled unset: name `CLOUDFLARE_WEB_ANALYTICS_ENABLED`, message `Disabled (default)`, `isSet` false, `isValid` true
- `CLOUDFLARE_WEB_ANALYTICS_ENABLED` `true` and token `abc`: name `CLOUDFLARE_WEB_ANALYTICS_TOKEN`, message `Set`, `isSet` true, `isValid` true, `isRequired` false
- enabled `true` and token unset: name `CLOUDFLARE_WEB_ANALYTICS_TOKEN`, `isSet` false, `isValid` false, `isRequired` true, message `CLOUDFLARE_WEB_ANALYTICS_TOKEN is required when CLOUDFLARE_WEB_ANALYTICS_ENABLED=true`

`runSidecarStartupValidation`: spy `process.exit` and `mockImplementation` so it throws `new Error('exit')` instead of stopping Vitest. Restore the spy.

- one required invalid result, `PODVERSE_STARTUP_VALIDATION_SILENT` unset: `console.error` receives the FATAL string for count `1`, and `process.exit` is called with `1`
- the same result with `PODVERSE_STARTUP_VALIDATION_SILENT` `1`: still calls `process.exit(1)`
- one required valid set result and silent `1`: does not call `process.exit`

`handleSidecarRequest`: build `IncomingMessage` on a `Socket` from `node:net`, and `ServerResponse` from that request. Spy `writeHead` and `end` with `mockImplementation` that returns the response and does not write to the socket. `socket.destroy()` when the test finishes.

- `POST` `/`: status 405, header `Cache-Control` `no-store`, body `Method Not Allowed`
- `GET` `/` with `healthMessage` `Web runtime-config sidecar is online`: JSON 200 of `{ status: 'ok', message: 'Web runtime-config sidecar is online' }` and both JSON headers
- `GET` `/nope`: status 404, body `Not Found`
- `GET` `/runtime-config` when `missingRequiredKeys` returns `['NEXT_PUBLIC_API_HOST']`: JSON 500 `{ error: 'Missing required runtime config values.', missingKeys: ['NEXT_PUBLIC_API_HOST'] }`
- `GET` `/runtime-config` when `missingRequiredKeys` returns `[]`: JSON 200 of the object `loadConfig` returned

Do not call `listenSidecar` in tests.

## Switch the two sidecars

After the test file is in the tree, edit both servers. Add `"@podverse/runtime-config-sidecar": "*"` to each sidecar `package.json` `dependencies`. Leave every other dependency as it is.

Each `server.ts`:

- Import the shared functions and `type SidecarRuntimeConfig` from `@podverse/runtime-config-sidecar`. Type-only import on its own line.
- Delete the local copies of the moved functions and the startup block and the `listen` call.
- Remove the file-level `eslint-disable no-console` once `console` is gone from that file.
- Drop imports that only the moved functions used. Web still imports the list-screen helpers from `@podverse/helpers` and the validators `validateOne` still calls from `@podverse/helpers-config`. Management still imports the validators its `validateOne` still calls. Neither file still imports `isAllowedCustomThemesUrl`, the display helpers, `isPodverseStartupValidationSilent`, or `@podverse/integrations-web/config`.
- `validateOne`'s `NEXT_PUBLIC_CUSTOM_THEMES_URL` branch becomes `return validateOptionalCustomThemesUrl(key, category);` and nothing else in `validateOne` changes.
- `buildValidationResults` still starts with `validateSidecarListenPort()` then `validateCloudflareWebAnalyticsRow()`, then the required-key loop, then the optional-key loop. Web then keeps the lightning both-set check and the image-proxy user-agent check, in that order, with the same messages. Management returns after the optional-key loop.
- `findMissingRequiredKeys` stays in each file. Web still appends `NEXT_PUBLIC_PROXY_USER_AGENT` when the image proxy flag is `true` and the user agent is missing. Management still returns `requiredKeys.filter(...)` only.
- Do not reorder, add, or remove entries of `requiredKeys`, `optionalKeys`, or `getCategory`. Do not change a category string. Do not change `DEFAULT_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS` or the list-screen and playlists helpers in the web file.

Both files end with:

```ts
runSidecarStartupValidation(buildValidationResults());

const server = http.createServer((req, res) => {
  handleSidecarRequest(req, res, {
    healthMessage: HEALTH_MESSAGE,
    loadConfig: () => buildSidecarRuntimeConfig(allKeys),
    missingRequiredKeys: findMissingRequiredKeys,
  });
});

listenSidecar(server);
```

`HEALTH_MESSAGE` is the existing string, not a new env var. Web: `Web runtime-config sidecar is online`. Management-web: `Management-web runtime-config sidecar is online`. Keep `import http from 'node:http'`. The `URL` import can go; the handler owns it.

## Root build scripts

In root `package.json`, append `packages/runtime-config-sidecar` immediately after `packages/helpers-config` in `build:packages` and in `build:packages:prod`. Do not reorder the other workspace names. Do not edit `watch:packages`. The sidecar bundle is produced by esbuild from `dist` at sidecar build time; `dev:all` already runs `build:packages:prod` before `build:sidecar:*`.

Do not edit Dockerfiles. Both sidecar Dockerfiles already `npm run build:packages` and then esbuild-bundle `src/server.ts`. The new package is inside that bundle the same way `@podverse/helpers-config` is. Do not add the package to the API, workers, or management-api runtime `COPY` lists.

Do not edit `docs/` or `.cursor/`. Do not rename an env var. Do not edit a k8s manifest or a migration.

From the repo root, run `make sync_lockfile` so `package-lock.json` matches the new workspace. Do not run tests.

## Leave unchanged

Key catalogs, `validateOne` branches other than the custom-themes call, health-message strings, listen address `0.0.0.0`, and the fatal-exit string. Valkey scripts, secret generators, Dockerfiles, and k8s manifests are not part of this change.
