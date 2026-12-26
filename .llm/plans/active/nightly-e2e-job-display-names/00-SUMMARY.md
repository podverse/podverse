# Nightly E2E skipped matrix job display names (#1136)

Issue: [#1136 — Nightly E2E skipped mobile matrix job shows raw ${{ matrix.platform }} name](https://github.com/podverse/podverse/issues/1136)

## Problem

When the Nightly E2E workflow selects the cloud mobile runner, the `mobile` job is skipped by its job-level `if:` before `strategy.matrix` expands. GitHub Actions then shows the literal name `mobile-${{ matrix.platform }}` in the run UI instead of a readable skipped job name. The `mobile-cloud` job uses the same name pattern and shows the raw expression when the self-hosted runner is selected instead.

This is cosmetic. The workflow actions, matrix expansion on runs, artifacts, and report job work correctly. No open PR, plan, or issue covered this before #1136.

## Requirement ledger

- **R1** (workflow) Remove the raw matrix expression from the `mobile` job display name in `.github/workflows/nightly-e2e.yml`.
- **R2** (workflow) Remove the raw matrix expression from the `mobile-cloud` job display name in `.github/workflows/nightly-e2e.yml`.
- **R3** (tests and docs) Keep the change-gate job-name matching and its tests aligned with the new display names, and update `docs/testing/NIGHTLY-E2E.md`.

## Decision

Remove the custom `name:` lines from the `mobile` and `mobile-cloud` jobs so GitHub uses the default matrix display names: `mobile (ios)` / `mobile (android)` and `mobile-cloud (ios)` / `mobile-cloud (android)` when a matrix runs, and the plain job id `mobile` / `mobile-cloud` when skipped. Do not add a plain `name:` line (it gives the same default suffix behavior) and do not change the job ids, `needs:`, matrix values, env vars, artifact names, or manifest suite ids.

`scripts/ci/nightly-change-gate.mjs` already accepts both the legacy hyphenated names (`mobile-ios`, `mobile-cloud-ios`) and the parenthesized names (`/^mobile \(/`, `/^mobile-cloud \(/`). Keep both patterns because baseline selection reads older workflow runs; add tests for the parenthesized names.

Out of scope: `.github/workflows/mobile-internal-build.yml` has `name: Build internal ${{ matrix.platform }}` with a dynamic `include` matrix that also carries `fingerprint`. Leave it unchanged in this plan. Ask the operator whether a follow-up should cover it.

## Handoff

- **Done:** Issue #1136 filed; plan set written in draft PR for branch `llm/nightly-e2e-job-display-names`.
- **Next agent work:** Implement plan 01 on `fix/nightly-e2e-job-display-names` from `origin/develop` after the operator approves the plan.
- **Operator decisions:** Should a follow-up also handle `mobile-internal-build.yml` `Build internal ${{ matrix.platform }}` (skipped when `needs.gate.outputs.any` is not `true`)? Recommended: leave it for now because its dynamic include carries a fingerprint value; handle it only if its skipped display becomes noisy.
- **Operator actions:** none.
- **Open questions and blockers:** none. Plan-only draft PR stays draft and is never merged.
