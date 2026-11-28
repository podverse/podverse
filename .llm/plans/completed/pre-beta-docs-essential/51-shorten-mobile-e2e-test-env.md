**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Shorten the mobile E2E environment contract

`apps/mobile/e2e/TEST-ENV.md` mixes a finished track diary with a second copy of the runbook in `apps/mobile/e2e/HOW-TO-RUN.md`. Keep the environment facts that page is linked for. Remove the diary and the copied commands.

Do not edit HOW-TO-RUN, the runner, YAML, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, or `docs/proposals/`.

## Rows

R6, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/mobile/e2e/TEST-ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## What the page is

Keep the path `apps/mobile/e2e/TEST-ENV.md`. HOW-TO-RUN, `apps/mobile/APPS-MOBILE.md`, and `.cursor/skills/mobile-e2e-screenshots/SKILL.md` link here. This plan does not change those files. Area V may change a URL later; there is no URL change from this plan.

Rewrite the page to the sections below. Do not keep "Step 5.17 is done", Track 6, Track 7, or any "now done" status. Do not keep the command blocks (prep, leave-running, health, installs, `player-screen`, UI-only terminal example, `open` report lines). Those commands live in HOW-TO-RUN sections 3–7.

## Page text

Use this structure and these facts. Prose, not a track log.

Title: `Mobile E2E test environment`

Opening: Mobile E2E flows run from the monorepo root. Maestro flows are `apps/mobile/e2e/<area>.yaml`. The runbook is [HOW-TO-RUN.md](./HOW-TO-RUN.md). This page is the environment contract.

### Flow classes

- Which flows are UI-only, API-backed, or API plus test-assets is [HOW-TO-RUN.md § One flow at a time](./HOW-TO-RUN.md#one-flow-at-a-time). Do not list flow names here.
- UI-only flows do not need the E2E API. API-backed flows do. `hello-world` is UI-only.
- Delete the sentence that API-backed coverage is future work. Auth, home, and library flows exist.

### API process

- `apiMobileE2e` listens on `API_PORT=4230` with `API_PUBLIC_BASE_URL=http://localhost:4230`.
- If port 4230 is busy, the starter fails. It does not fall back to 4030.
- `scripts/mobile/e2e-api.sh` rebuilds `@podverse/helpers-config` and `@podverse/api`, then starts with `buildPodverseApiTestEnv({ profile: 'apiMobileE2e' })` and `PODVERSE_SKIP_DOTENV=true`. Same idea as web Playwright `apiWebE2e` on 4030.
- `make local_env_setup` writes `apps/mobile/.env` for the mobile client. That file does not configure the API process `mobile:e2e:api` starts.
- `npm run mobile:dev:e2e` exports `EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=http://localhost:4230/api/v2` and `EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=http://10.0.2.2:4230/api/v2` before `expo start`.
- `make local_env_setup` can set day-to-day client URLs from `LOCAL_API_*`, often `localhost:3000`. API-backed Maestro uses `mobile:dev:e2e`, so the running app targets `:4230/api/v2` even when `.env` says otherwise.
- The app resolves the base URL with `Platform.select` (`ios` localhost, `android` `10.0.2.2`). Unset variables stay empty so a UI-only flow still runs.
- Delete the three "API expectations" bullets that say to pick an API URL and export it, and that say not to assume the web seed layout. The seed line below is the contract.

### Test-assets

- Leave-running server: `npm run mobile:e2e:test-assets` (`podverse-test-assets` on port 2111, bind `0.0.0.0`). Do not reuse **Dev**'s `dev:test-assets` (it binds localhost).
- Health: `npm run mobile:e2e:test-assets:health`.
- The runner's `flow_needs_test_assets` fails fast when a playback flow runs without `:2111`.
- Android rewrites enclosure hosts `localhost:2111` and `127.0.0.1:2111` to `10.0.2.2:2111` in `resolveE2eMediaUrl` when `EXPO_PUBLIC_MOBILE_E2E=1`.

### Seed

- `make mobile_e2e_deps` reuses shared `test_deps` (Postgres `5732`, Valkey `6679`).
- `make mobile_e2e_seed` reuses `e2e_seed_web` (`tools/web/seed-e2e.mjs`).
- `npm run mobile:e2e:test:all` and an API-backed `npm run mobile:e2e:test` run call `make mobile_e2e_seed` before Maestro. A separate seed command is not part of the runbook. Delete the sentence that says the default test does not seed.
- Seeded auth: email `e2e-user@example.com`, password `Test!1Aa`.
- Most flows tap `e2e-quick-login`. That control renders when Metro `__DEV__` is on and `EXPO_PUBLIC_MOBILE_E2E=1`. `auth-login` types this email and password into the form.
- Other accounts (change-password, perf, taste profile) stay in HOW-TO-RUN § One flow at a time. Do not copy those paragraphs.

### Commands

One sentence: the terminals, health checks, and installs are [HOW-TO-RUN.md](./HOW-TO-RUN.md) sections 3–7. Do not paste them on this page.

## Links

The only doc link on the page is HOW-TO-RUN, including `#one-flow-at-a-time`. That heading stays (plan 50). No other link to retarget.

## Moves

none
