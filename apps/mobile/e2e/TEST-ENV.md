# Mobile E2E test environment

Mobile E2E flows run from the monorepo root. Maestro flows are `apps/mobile/e2e/<area>.yaml`. The
runbook is [HOW-TO-RUN.md](./HOW-TO-RUN.md). This page is the environment contract.

## Flow classes

Which flows are UI-only, API-backed, or API plus test-assets is
[HOW-TO-RUN.md § One flow at a time](./HOW-TO-RUN.md#one-flow-at-a-time).

UI-only flows do not need the E2E API. API-backed flows do. `hello-world` is UI-only. Auth, home,
and library flows exist.

## API process

`apiMobileE2e` listens on `API_PORT=4230` with `API_PUBLIC_BASE_URL=http://localhost:4230`. If
port 4230 is busy, the starter fails. It does not fall back to 4030.

`scripts/mobile/e2e-api.sh` rebuilds `@podverse/helpers-config` and `@podverse/api`, then starts
with `buildPodverseApiTestEnv({ profile: 'apiMobileE2e' })` and `PODVERSE_SKIP_DOTENV=true`. That
is the same idea as web Playwright `apiWebE2e` on 4030.

`make local_env_setup` writes `apps/mobile/.env` for the mobile client. That file does not
configure the API process `mobile:e2e:api` starts.

`npm run mobile:dev:e2e` exports
`EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=http://localhost:4230/api/v2` and
`EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=http://10.0.2.2:4230/api/v2` before `expo start`.

`make local_env_setup` can set day-to-day client URLs from `LOCAL_API_*`, often `localhost:3000`.
API-backed Maestro uses `mobile:dev:e2e`, so the running app targets `:4230/api/v2` even when
`.env` says otherwise.

The app resolves the base URL with `Platform.select` (`ios` localhost, `android` `10.0.2.2`).
Unset variables stay empty so a UI-only flow still runs.

Maestro host-JVM `runScript` API helpers read `E2E_API_BASE_URL`, falling back to
`http://localhost:4230/api/v2` for local runs. Device-cloud runs pass
`E2E_API_BASE_URL=http://bs-local.com:4230/api/v2` (derived from the manifest `tunnelHost`)
through BrowserStack `setEnvVariables`. Override it with
`scripts/ci/device-cloud.mjs run --e2e-api-base-url`.

## Test-assets

The leave-running server is `npm run mobile:e2e:test-assets` (`podverse-test-assets` on port
2111, bind `0.0.0.0`). Do not reuse **Dev**'s `dev:test-assets` (it binds localhost).

Health is `npm run mobile:e2e:test-assets:health`.

The runner's `flow_needs_test_assets` fails fast when a playback flow runs without `:2111`.

Android rewrites enclosure hosts `localhost:2111` and `127.0.0.1:2111` to `10.0.2.2:2111` in
`resolveE2eMediaUrl` when `EXPO_PUBLIC_MOBILE_E2E=1`.

## Seed

`make mobile_e2e_deps` reuses shared `test_deps` (Postgres `5732`, Valkey `6679`).
`make mobile_e2e_seed` reuses `e2e_seed_web` (`tools/web/seed-e2e.mjs`).

`npm run mobile:e2e:test:all` and an API-backed `npm run mobile:e2e:test` run call
`make mobile_e2e_seed` before Maestro. A separate seed command is not part of the runbook.

Seeded auth uses email `e2e-user@example.com` and password `Test!1Aa`.

Most flows tap `e2e-quick-login`. That control renders when Metro `__DEV__` is on and
`EXPO_PUBLIC_MOBILE_E2E=1`. `auth-account-journey` types this email and password into the form.

## Commands

The terminals, health checks, and installs are [HOW-TO-RUN.md](./HOW-TO-RUN.md) sections 3–7.
