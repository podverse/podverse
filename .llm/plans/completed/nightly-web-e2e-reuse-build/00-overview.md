# Plan: Reuse single build across Playwright E2E variants

## **Expected Savings: ~10–20 minutes saved per nightly run (~15–25% faster `web-api` / ~8–10x fewer redundant builds)**

## Implementation PR requirement

When opening or summarizing the implementation PR, include a **large bold heading** (e.g., `## **Expected Savings: ...**`) near the top summarizing the concrete expected before/after savings (minutes saved, percentage speedup, redundant builds eliminated) so the operator does not miss it.

## Gate

**Completed (2026-12-26):** Implemented and merged in [PR #1151](https://github.com/podverse/podverse/pull/1151); issue [#1146](https://github.com/podverse/podverse/issues/1146) filed and closed. Nightly E2E [run 52018064551](https://github.com/podverse/podverse/actions/runs/52018064551) was cancelled so these efficiency improvements could land before the next full nightly run. Baseline timing reference: completed full run [51931977304](https://github.com/podverse/podverse/actions/runs/51931977304).

Implemented on `chore/nightly-web-e2e-reuse-build` off `origin/develop`. This `llm/nightly-web-e2e-reuse-build` PR is plan-only, stays draft, and is never merged.

## Problem

`scripts/ci/run-nightly-web-api.sh` runs **8 `@podverse/web` Playwright variants** and **2 `@podverse/management-web` variants** sequentially in the same job:

- `web`, `web-cloudflare-enabled`, `web-cookie-consent-enabled`, `web-signup-enabled`, `web-custom-themes-native`, `web-custom-themes-remote`, `web-custom-themes-combo`, `web-catalog-restricted`
- `management-web`, `management-web-cloudflare-enabled`

Every single variant's Playwright `webServer` config (`apps/web/playwright.e2e-webservers.ts` and `apps/management-web/playwright.config.ts`) runs full builds from scratch before starting servers:

- `npm run build -w @podverse/helpers-config && npm run build -w @podverse/api`
- `npm run build -w @podverse/web-sidecar`
- `bash scripts/e2e/build-and-start-next-standalone.sh @podverse/web` (full `next build` + `postbuild:standalone`)
- Same pattern for `@podverse/management-api`, `@podverse/management-web-sidecar`, and `@podverse/management-web`.

`scripts/e2e/build-and-start-next-standalone.sh` already strips `NEXT_PUBLIC_CUSTOM_THEMES_URL` and `RUNTIME_CONFIG_URL` during `next build` because those variants differ only by **runtime** environment variables. Rebuilding the exact same artifacts 8–10 times wastes ~10–20 minutes per nightly run with zero testing benefit.

## Goals

- Build `@podverse/helpers-config`, `@podverse/api`, `@podverse/web-sidecar`, `@podverse/web`, `@podverse/management-api`, `@podverse/management-web-sidecar`, and `@podverse/management-web` **once** per job, then start each Playwright variant with its runtime env vars without rebuilding.
- Preserve default local developer behavior (rebuilding automatically when running a single Playwright command locally) unless an explicit opt-in env flag (e.g. `E2E_SKIP_BUILD=1`) is set.
- Zero change to test isolation, server restarts between variants, or test assertions.

## Scope and files

- `scripts/e2e/build-and-start-next-standalone.sh`
- `apps/web/playwright.e2e-webservers.ts`
- `apps/management-web/playwright.config.ts`
- `apps/management-web/playwright.management-api-env.ts`
- `scripts/ci/run-nightly-web-api.sh` (only the prebuild + `E2E_SKIP_BUILD=1` handoff; coordinate if Workstream 3 splits the script)

## Implementation plan

1. **Audit every Playwright variant config** in `apps/web/` and `apps/management-web/` to confirm whether any variant requires a distinct build-time `NEXT_PUBLIC_*` env var (as opposed to runtime env / sidecar runtime config).
   - Any variant that truly requires a build-time env var must stay on the build path (never serve a stale build that could cause false positives).
2. **Add `E2E_SKIP_BUILD=1` support**:
   - In `scripts/e2e/build-and-start-next-standalone.sh`: when `E2E_SKIP_BUILD=1`, assert the standalone bundle exists (fail fast if missing), skip `next build` and `postbuild:standalone`, and `exec npm run start:standalone -w "$WORKSPACE"` with the runtime env vars.
   - In `apps/web/playwright.e2e-webservers.ts` and `apps/management-web/playwright.config.ts`: when `process.env.E2E_SKIP_BUILD === '1'`, omit the `npm run build -w ... &&` prefixes for `helpers-config`, `api`, `web-sidecar`, `management-api`, and `management-web-sidecar` (verify `dist/` exists before starting).
3. **Wire prebuild once in CI**:
   - Run the single build step once before the Playwright variants and pass `E2E_SKIP_BUILD=1` to all compatible variants.
4. **Add a regression check**:
   - Ensure `E2E_SKIP_BUILD=1` fails fast with a clear error if expected `dist/` or `.next/standalone` output is missing.

## Verification

- Verify each variant still restarts its servers cleanly with its own runtime env vars (`reuseExistingServer: false`).
- Compare total runtime of the 10 Playwright variants before and after.
- Run at least one variant locally with and without `E2E_SKIP_BUILD=1` via the repo `make` E2E targets.

## Non-goals

- Do not share a running Next.js/API process across variants with different runtime configs.
- Do not skip builds for any variant that depends on build-time `NEXT_PUBLIC_*` inlining.

## Handoff

- **Done:** Plan authored, unblocked, and implemented in [PR #1151](https://github.com/podverse/podverse/pull/1151) (merged); issue [#1146](https://github.com/podverse/podverse/issues/1146) closed. Plan moved to `.llm/plans/completed/nightly-web-e2e-reuse-build/00-overview.md`. Post-merge Nightly E2E [run 52036431726](https://github.com/podverse/podverse/actions/runs/52036431726) on `develop` (`1eedbedf07`) verified the reuse path against baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304): `web-api` took 53m00s vs 79m02s (~26m saved, ~33% faster), the prebuild log shows all 7 builds plus both `postbuild:standalone` steps once, Playwright variant logs contain no build commands, and each variant restarted fresh server processes with its own runtime env. Variant runtimes dropped from ~1m to 4–6s for the small web variants (management-web-cloudflare 39.9s → 3.6s, management-web 1.9m → 53.4s, web-catalog-restricted 2.4m → 1.1m). The run's failures are the same pre-existing E2E failures as baseline (71 web + 3 web-catalog-restricted + 1 management-web; zero newly failing, 2 baseline failures now passing).
- **Next agent work:** none.
- **Operator decisions:** none.
- **Operator actions:** none. Focused local `web` smoke variant passed with and without `E2E_SKIP_BUILD=1` (`2 passed (1.0m)` on rebuild vs `2 passed (6.5s)` on reuse). Plan-only draft PR stays draft and is never merged; it was closed as completed.
- **Open questions and blockers:** none.
