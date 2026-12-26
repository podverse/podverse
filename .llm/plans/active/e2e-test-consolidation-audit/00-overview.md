# Plan: Audit and consolidate redundant web Playwright specs and mobile Maestro flows

## **Expected Savings: ~20–40% faster mobile cloud (~30–60 min saved per platform from fewer cold starts) + ~15–30% faster web Playwright (less retry/duplication overhead)**

## Implementation PR requirement

When opening or summarizing the audit summary and any follow-up implementation PR(s), include a **large bold heading** (e.g., `## **Expected Savings: ...**`) near the top summarizing the concrete expected before/after savings (minutes saved, percentage/multiplier speedup, flows/specs consolidated) so the operator does not miss it.

## Gate

**Unblocked (2026-12-26):** Ready for audit now. Nightly E2E [run 52018064551](https://github.com/podverse/podverse/actions/runs/52018064551) was cancelled so we can land these cleanup and efficiency improvements before the next full nightly run. Use the completed full baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304) (`nightly-web-api`, `nightly-mobile-ios`, `nightly-mobile-android`, `nightly-report`) for per-spec and per-flow duration, failure, retry, and skip data.

Before deleting or merging any tests, present the audit table to the operator for sign-off. File a GitHub issue before the first product edit and land approved changes on `chore/e2e-test-consolidation` (or split per surface: web vs mobile). This `llm/e2e-test-consolidation-audit` PR is plan-only and stays draft.

## Problem

1. **Mobile Maestro suite has ~99 flows (`apps/mobile/e2e/*.yaml`)**:
   - On BrowserStack, each separate flow pays a ~30–60s cold-start + dev-client + tunnel launch overhead, resulting in **~2h09m for iOS** and **~2h02m for Android** (even with 35 flows skipped in [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304)).
   - Many flows are small, single-concern flows in tight clusters that launch the app separately for closely related checks (for example: 12+ `add-by-rss-*.yaml` flows, multiple `auth-*.yaml`, `taste-profile-*.yaml`, `membership-*.yaml`, `v4-*.yaml`).
   - `TIMEOUT_SLOWEST=120000` (2 minutes) means a failing wait burns 2 minutes before failing.
2. **Web Playwright suite has 396 tests (`apps/web/e2e/*.spec.ts`)**:
   - Runs in **57.7 minutes** (`workers: 1`, `retries: 2` on CI).
   - Failing specs are retried twice (3× cost), and some specs may overlap with unit/API tests or duplicate navigation/setup across small specs.

## Goals

- Produce a data-backed audit from the completed Nightly E2E run identifying:
  1. Top slowest Playwright specs and Maestro flows.
  2. Redundant tests already covered by faster unit/API tests or another E2E spec/flow.
  3. Small Maestro flows that can be safely merged into cohesive journey flows to eliminate repeated ~30–60s cold-start overhead without losing assertions.
  4. Timeout/retry tuning opportunities (`TIMEOUT_SLOWEST`, Playwright `retries: 1` vs `2` on nightly) that save time without introducing flakiness or false positives.
- Execute only operator-approved consolidations/removals, preserving behavioral coverage.

## Settled decisions (2026-12-26)

- **Nightly Playwright CI retries:** Reduce `retries` on nightly CI from `2` to `1` (catches 1-off flakes while cutting deterministic failure cost from 3× to 2× and avoiding masking chronic flakiness).

## Scope and files

- Audit inputs: artifacts from completed Nightly E2E run (`playwright.json`, `device-cloud-result.json`).
- Candidate files (only after audit sign-off):
  - `apps/mobile/e2e/*.yaml`
  - `apps/web/e2e/*.spec.ts`
  - `makefiles/local/e2e-spec-order-web.txt`
  - `apps/mobile/e2e/shared/timeouts.env` / `scripts/ci/run-nightly-mobile-cloud.sh`

## Implementation plan

1. **Extract timing breakdown from completed run 52018064551**:
   - Rank all 396 web Playwright tests and all ~99 mobile Maestro flows (iOS + Android) by duration and failure/retry cost.
2. **Audit mobile Maestro clusters**:
   - Review `add-by-rss-*` (12+ flows), `auth-*`, `membership-*`, `taste-profile-*`, `v4-*`, and `playback-*` clusters.
   - Propose concrete merges (e.g., combining small anonymous or signed-in checks that share the exact same setup) and note exact assertions preserved.
   - Check why 35 flows were skipped in run 51931977304 (e.g. BrowserStack build timeout or session abort after consecutive failures).
3. **Audit web Playwright specs**:
   - Identify specs spending disproportionate time in repeated logins/navigation or testing logic already covered by Vitest/API integration tests.
   - Evaluate `retries: 1` vs `2` in CI (keeping flake protection while cutting 3× penalty on deterministic failures).
4. **Operator review & split execution**:
   - Present the proposed cut/merge table with estimated minutes saved and coverage mapping.
   - After sign-off, split approved mobile vs web changes into separate PRs so they can be verified independently.

## Verification

- Every removed or merged test maps explicitly to the remaining test(s) that still assert the behavior.
- Re-run affected Playwright specs (`make e2e_test_web_report_spec SPEC=...`) and Maestro flows after consolidation.

## Non-goals

- Never remove unique coverage of user-facing flows, authz matrices, or membership states without explicit operator sign-off.
- Never lower timeouts to values that cause false negatives or hide real regressions.
