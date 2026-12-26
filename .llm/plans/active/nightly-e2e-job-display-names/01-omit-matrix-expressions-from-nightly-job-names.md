# 01 — Omit matrix expressions from nightly E2E job names

**Model:** DeepSeek V4.1 Flash 1214 · **Reasoning:** high

## Issue

[#1136](https://github.com/podverse/podverse/issues/1136)

## Goal

Make skipped matrix jobs in `.github/workflows/nightly-e2e.yml` show a readable job name instead of the raw `${{ matrix.platform }}` expression. GitHub never expands a matrix for a job skipped by its job-level `if:`; without the expression in `name:`, GitHub appends the matrix values to running jobs and shows the plain job id when skipped.

## Rows

R1, R2, R3

## Runs after

none

## Files

- `.github/workflows/nightly-e2e.yml`
- `scripts/ci/nightly-change-gate.test.mjs`
- `docs/testing/NIGHTLY-E2E.md`

## Branch and PR

- Worktree branch: `fix/nightly-e2e-job-display-names`, branched from `origin/develop` in a new sibling worktree.
- Commit subjects end with `(#1136)`.
- Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
- Push the branch and open a PR into `develop`. Do not merge.

## Step-by-Step

1. In `.github/workflows/nightly-e2e.yml`, remove these two job `name:` lines:
   - `name: mobile-${{ matrix.platform }}` from the `mobile` job (around line 351).
   - `name: mobile-cloud-${{ matrix.platform }}` from the `mobile-cloud` job (around line 437).
   Keep the `mobile` and `mobile-cloud` job ids, `needs:`, matrix definitions, job-level `if:`, env vars, artifact names (`nightly-mobile-${{ matrix.platform }}`), and step names unchanged. Do not change any other workflow.
2. Do not edit `scripts/ci/nightly-change-gate.mjs`. It already matches the parenthesized names (`/^mobile \(/`, `/^mobile-cloud \(/`) and keeps the hyphenated names for historical runs.
3. Extend `scripts/ci/nightly-change-gate.test.mjs` with a test that `classifyWorkflowRun` treats a successful `mobile-cloud (ios)` job as a mobile run (`mobileRan: true`) and a skipped `mobile-cloud (android)` job as not run. Add a test that a run whose only mobile job is the skipped plain `mobile` name (no expanded suffix) has `mobileRan: false`. Keep the existing hyphenated-name tests passing.
4. Update `docs/testing/NIGHTLY-E2E.md`:
   - Item 4 (`mobile` matrix): change the displayed job names from `mobile-ios`, `mobile-android` to `mobile (ios)`, `mobile (android)`, and note that a skipped job shows as `mobile`.
   - Item 6 (`mobile-cloud` matrix): change the displayed job names from `mobile-cloud-ios`, `mobile-cloud-android` to `mobile-cloud (ios)`, `mobile-cloud (android)`, and note that a skipped job shows as `mobile-cloud`.
   Keep artifact names (`nightly-mobile-<platform>`) and suite ids (`mobile-<platform>`) unchanged.
5. Do not edit `.github/workflows/mobile-internal-build.yml`.

## Tests

- `node --test scripts/ci/nightly-change-gate.test.mjs`
- Confirm `.github/workflows/nightly-e2e.yml` parses as YAML with the check CI uses.
- `git diff --check`

## Release scratchpad

none

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this plan set from
`.llm/plans/active/nightly-e2e-job-display-names/` to
`.llm/plans/completed/nightly-e2e-job-display-names/` in this worktree and commit it, then delete
the plan files from the branch in a second commit and push, following **plan-completion** § Plan
Files in a PR. Open the PR; do not merge.
