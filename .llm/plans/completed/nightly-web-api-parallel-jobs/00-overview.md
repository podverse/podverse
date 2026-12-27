# Plan: Split and shard nightly web-api workflow jobs

## **Expected Savings: ~3x faster `web-api` wall-clock (~75 min → ~20–25 min) + ~40–60% faster `apps/web` Vitest**

## Implementation PR requirement

When opening or summarizing the implementation PR, include a **large bold heading** (e.g., `## **Expected Savings: ...**`) near the top summarizing the concrete expected before/after savings (wall-clock speedup like `~3x faster`, Vitest speedup, artifact reduction from `E2E_STEP_SCREENSHOTS=false`) so the operator does not miss it.

## Gate

**Unblocked (2026-12-26):** Ready for implementation now. Nightly E2E [run 52018064551](https://github.com/podverse/podverse/actions/runs/52018064551) was cancelled so we can land these efficiency improvements before the next full nightly run. Use completed full baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304) for per-suite duration comparison.

File a GitHub issue before the first product edit and land the implementation on a `chore/nightly-web-api-parallel-jobs` branch. This `llm/nightly-web-api-parallel-jobs` PR is plan-only and stays draft.

## Problem

In `.github/workflows/nightly-e2e.yml`, the single `web-api` job runs everything strictly sequentially on one `ubuntu-latest` runner (~65–77 minutes wall-clock):

1. `npm ci --prefix apps/mobile` + `mobile-unit` + all 40+ workspace unit tests (with `apps/web` Vitest recreating `jsdom` 251 times — 160s / 65% of tracked time in `unit-apps-web.log`).
2. `make e2e_deps` + `make e2e_seed`.
3. All 3 API integration suites (`apps/api`, `apps/management-api`, `apps/management-api` real admin session).
4. `seed-web` + `seed-management-web`.
5. All 10 Playwright suites sequentially with `workers: 1` and `E2E_STEP_SCREENSHOTS=true` (main `web` suite alone takes **57.7 minutes** for 396 specs).

## Goals

- Cut `web-api` wall-clock time from **~75 min to ~20–25 min** via job-level parallelism and Playwright sharding, while keeping `workers: 1` inside each shard so DB/state isolation stays 100% deterministic (zero false positives).
- Speed up `apps/web` Vitest by evaluating `pool: 'vmThreads'` (as recommended by Vitest's own performance diagnostic) while keeping per-file isolation.
- Evaluate whether nightly should capture `E2E_STEP_SCREENSHOTS` on all passing steps or only on failure / opt-in.

## Settled decisions (2026-12-26)

- **Nightly `E2E_STEP_SCREENSHOTS`:** Set `E2E_STEP_SCREENSHOTS=false` in nightly web/management-web CI and rely on Playwright's `screenshot: 'only-on-failure'` (plus `trace: 'retain-on-failure'`). Local `make` report targets and on-demand visual checks keep `E2E_STEP_SCREENSHOTS=true`.
- **Shard count:** Target 4 `web-e2e` shards (each keeping `workers: 1` for DB determinism), tuned against the completed baseline run `52018064551`.

## Scope and files

- `.github/workflows/nightly-e2e.yml`
- `apps/web/vitest.config.ts`
- `scripts/ci/run-nightly-web-api.sh` (or dedicated split entrypoints called per job)
- `report` job artifact aggregation in `.github/workflows/nightly-e2e.yml`

## Implementation plan

1. **Split `web-api` into parallel GitHub Actions jobs**:
   - `unit-tests`: runs all workspace unit tests + `mobile-unit` (no Docker DB, no Playwright browser install).
   - `api-integration`: starts Postgres/Valkey, seeds, and runs `apps/api` + `apps/management-api` + real admin-session integration suites (no Playwright install, no mobile deps).
   - `web-e2e` matrix (`shard: [1, 2, 3, 4]` of `4`): each shard boots its own disposable DB + servers, runs `playwright test --shard=${{ matrix.shard }}/4` with `workers: 1`, and uploads its fragment artifact (`nightly-web-e2e-shard-${{ matrix.shard }}`).
   - `web-variants-and-mgmt-e2e`: runs the 7 small web variant suites + 2 `management-web` suites in parallel with the `web-e2e` shards.
2. **Update the `report` job**:
   - Accept artifacts from the split jobs (`nightly-unit`, `nightly-api-integration`, `nightly-web-e2e-shard-*`, `nightly-web-variants-mgmt`) and pass all fragments cleanly into `org-shared/scripts/testing/test-report/normalize.mjs`.
   - Keep fallback failure fragments if any individual job/shard fails to produce a manifest.
3. **Evaluate Vitest `pool: 'vmThreads'` for `apps/web/vitest.config.ts`**:
   - Benchmark `apps/web` unit tests with `pool: 'vmThreads'` vs default `forks`, verifying all 251 test files pass with no cross-file state leakage.
4. **Decide on `E2E_STEP_SCREENSHOTS` for nightly** (operator decision):
   - Measure wall-clock difference between `E2E_STEP_SCREENSHOTS=true` vs `false` (or failure-only screenshots) on a full shard.

## Verification

- `npm run test -w @podverse/web` passes with zero regressions.
- `report` job normalizes all split artifacts into a single `test-run-summary.json` / `.md` with matching total test counts compared to the baseline run.
- Verify no shard skips or duplicates specs (total spec count matches unsharded baseline).

## Non-goals

- Do not enable `fullyParallel: true` or `workers > 1` against a shared DB (would introduce flaky cross-test DB contention).
- Do not change mobile cloud jobs (handled in separate plans).
