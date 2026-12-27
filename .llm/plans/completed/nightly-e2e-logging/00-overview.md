# Plan: Nightly E2E concise progress logging and error surfacing

## **Expected Savings: ~90% smaller console logs, live 60–120s progress visibility (eliminating 2+ hours of silent polling), and instant `::error::` failure surfacing**

## Implementation PR requirement

When opening or summarizing the implementation PR, include a **large bold heading** (e.g., `## **Expected Savings: ...**`) near the top summarizing the concrete expected before/after savings (log line reduction, silent-gap elimination, failure triage speedup) so the operator does not miss it.

## Gate

**Unblocked (2026-12-26):** Ready for implementation now. Nightly E2E [run 52018064551](https://github.com/podverse/podverse/actions/runs/52018064551) was cancelled so we can land these logging and efficiency improvements before the next full nightly run. Use completed full baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304) for log/timing comparison.

File a GitHub issue before the first product edit and land the implementation on a `chore/nightly-e2e-logging` branch. This `llm/nightly-e2e-logging` PR is plan-only and stays draft.

## Problem

1. **Device-cloud polling is completely silent for 2+ hours**: `pollBuild()` in `scripts/ci/device-cloud.mjs` polls BrowserStack every 15s for up to 4 hours without emitting a single progress line, then dumps the entire ~3,000-line `device-cloud-result.json` payload (all 99 flows) to stdout at the end.
2. **Web/API logs are ~11,000 lines of unfiltered chatter**: `scripts/ci/run-nightly-web-api.sh` pipes full stdout of 40+ workspace Vitest runs, 3 API integration suites, and 10 Playwright suites directly into the GitHub Actions job log with no `::group::` folding, no per-stage timing summary, and no `::error::` annotations.

## Goals

- Surface **live, low-noise progress** so an operator checking an in-progress run can tell within seconds what stage is running, how long it has been running, and whether it is advancing.
- **Silence bulky passing output** in the Actions console while preserving full logs in `.artifacts/nightly/.../logs/*.log`.
- **Reliably surface failures** with concise `::error::` annotations and a short failure list at the end of each stage.

## Settled decisions (2026-12-26)

- **Passing suite verbosity:** Print a concise **1-line summary** per passing suite (`PASS | <suite> | <counts> | <duration>`) in the main Actions console (silence bulky passing output while keeping full raw logs in `.artifacts/nightly/.../logs/*.log`). On failure, emit `::error::` annotations and print the failure tail/summary.
- **Device-cloud heartbeat:** Emit stage transitions + a 1-line heartbeat every 60–120s during `pollBuild()`, and replace the raw ~3,000-line JSON stdout dump with a compact summary + failed flow list.

## Scope and files

- `scripts/ci/device-cloud.mjs`
- `scripts/ci/device-cloud.test.mjs`
- `scripts/ci/run-nightly-web-api.sh`
- `scripts/ci/run-nightly-mobile-cloud.sh`

## Implementation plan

1. **Device-cloud stage + heartbeat logging (`scripts/ci/device-cloud.mjs`)**:
   - Emit concise timestamped stage lines to stderr/stdout: app upload/cache hit, suite zip/upload, tunnel ready, build started (`buildId`, platform, device, flow count).
   - During `pollBuild()`, emit a 1-line heartbeat on status change and on a configurable interval (e.g., every 60s–120s): elapsed time, build status, and session/flow completion counts when returned by the provider.
   - During `downloadFlowArtifacts()`, emit a brief start/end summary (count of flows downloaded, total MB, error count) instead of silence.
   - Replace the full raw JSON stdout dump at completion with a compact summary (status, duration, pass/fail/skip counts, and failed flow names); full JSON remains in `device-cloud-result.json`.
2. **Folded, summarized web/API logs (`scripts/ci/run-nightly-web-api.sh`)**:
   - Keep writing full output to `$LOG_DIR/<name>.log`.
   - For passing unit/API/Playwright steps, print a single summary line (`PASS | <suite> | <counts> | <duration>`), or wrap verbose output in `::group::<suite>` / `::endgroup::` when `GITHUB_ACTIONS=true`.
   - On failure, emit `::error title=<suite>::...` and print only the tail/failure summary to the main console, pointing to the full log artifact.
   - Emit a stage-start banner (`[HH:MM:SS UTC] Starting <stage>`) before each major phase (unit tests, deps/seed, API integration, each Playwright variant) so in-progress steps are immediately visible.
3. **Folded setup logs in `scripts/ci/run-nightly-mobile-cloud.sh`**:
   - Wrap `deps`, `seed`, `mobile-api`, and `mobile-test-assets` in `::group::` / `::endgroup::` with 1-line pass/fail + duration summaries.
   - Surface failure messages via `::error::` on non-zero exit.
4. **Unit tests**:
   - Update `scripts/ci/device-cloud.test.mjs` to cover progress heartbeat callbacks/output and verify stdout stays compact without leaking credentials.

## Verification

- `npm run lint` and `npm run type-check`
- `node --test scripts/ci/device-cloud.test.mjs`
- Manual `workflow_dispatch` on a nightly or on-demand E2E run to verify Actions log folding, heartbeats, and `::error::` annotations.

## Non-goals

- Do not alter test assertions, retries, or pass/fail exit codes.
- Do not change the normalized report JSON schema (`manifest.json`, `test-run-summary.json`).

## Handoff

- **Done:** Plan authored, unblocked, and implemented in [PR #1150](https://github.com/podverse/podverse/pull/1150) (merged as `0daef2b9db93f7a7af3b09195772d493cc90ddc6`); issue [#1147](https://github.com/podverse/podverse/issues/1147) implementation landed from `chore/nightly-e2e-logging` (`937511d`). On-demand mobile live verification passed in [run 52036190649](https://github.com/podverse/podverse/actions/runs/52036190649): setup `::group::` folding and `PASS` summaries, timestamped device-cloud stages, 60s heartbeats, compact summary, and full JSON artifact. Plan moved to `.llm/plans/completed/nightly-e2e-logging/00-overview.md`.
- **Next agent work:** none.
- **Operator decisions:** none.
- **Operator actions:** Confirm concise web/API logging and `::error::` failure annotations on the next normal Nightly E2E run on `develop`.
- **Open questions and blockers:** Nightly web/API and failure-annotation verification is deferred to the next normal Nightly E2E run. Plan-only draft PR #1139 stays draft and is never merged.
