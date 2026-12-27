# Smoke deploy gate

Smoke is the curated, deploy-blocking test tier. It is the only blocking automated test tier
beyond static checks and runs on `/test` and automatically before staging publish. A smoke
failure blocks publishing or promoting images.

- Manifest: [scripts/testing/smoke-suite.json](/scripts/testing/smoke-suite.json)
- Runner: [scripts/ci/run-smoke.sh](/scripts/ci/run-smoke.sh) (`npm run test:smoke`)
- Report contract: [TEST-REPORT-SCHEMA.md](/org-shared/docs/testing/TEST-REPORT-SCHEMA.md) and
  [TEST-REPORTING.md](/org-shared/docs/testing/TEST-REPORTING.md)
- Policy: [TEST-TIERS.md](/org-shared/docs/testing/TEST-TIERS.md)

## What runs

The manifest is the single explicit list. `run-smoke.sh` reads it and does not add hidden
tests. The Linux smoke job currently runs:

- `unit` — `npm run test:unit`
- `api-integration` — `npm run test:e2e:api`
- `web` — `apps/web/e2e/smoke.spec.ts`
- `management-web` — `apps/management-web/e2e/smoke.spec.ts`

The manifest also lists the mobile smoke flows (`hello-world`, `api-health`,
`locale-switch-home-smoke`) under the `mobile` job. No mobile workflow is created here; the
device-cloud plan wires the separate mobile smoke job once a reliable runner exists. Mobile
smoke keeps its own budget and is not part of the Linux deploy gate yet.

Budget target: 10–15 minutes on a Linux runner after dependencies and build. The workflows
reuse the job's existing build, cache Playwright Chromium, and skip rebuilding packages inside
`run-smoke.sh`.

## Local commands

From the Podverse root:

```bash
npm run test:unit
make test_deps
npm run test:e2e:api
make e2e_test_web_report_spec SPEC=apps/web/e2e/smoke.spec.ts
make e2e_test_management_web_report_spec SPEC=apps/management-web/e2e/smoke.spec.ts
```

Run the manifest end to end, with normalized reports:

```bash
npm run test:smoke
```

`npm run test:smoke` prepares test dependencies and builds packages unless
`SMOKE_SKIP_DEPS=1` or `SMOKE_SKIP_BUILD=1` is set. Report targets accept
`E2E_STEP_SCREENSHOTS=false` to skip per-step images; `run-smoke.sh` defaults to enabled and honors
the same env var. Reports land in `.artifacts/smoke/`:
`test-run-summary.json`, `test-run-summary.md`, `reports/`, `logs/`, and `fragments/`.

## What blocks deploy

- **`/test` (`ci.yml` `validate`)**: runs `make test_deps`, Playwright Chromium setup, and
  `bash scripts/ci/run-smoke.sh` after build. A smoke failure fails the existing required
  `validate` status. The workflow uploads `smoke-report` (14-day retention) and appends the
  Markdown summary to the job summary.
- **Staging publish (`publish-staging.yml` `validate`)**: runs the same smoke gate before
  `reserve-version`, `publish-base-images`, and `publish-docker` start (they already need
  `validate`). It uploads `smoke-report` and writes the job summary.
- **Production promotion (`publish-main.yml` `require-smoke`)**: checks GitHub Actions for a
  completed, successful `Publish (staging)` run on the exact commit being promoted. `promote`
  needs `require-smoke`, so a commit without a green staging publish—including the smoke
  gate—cannot promote.
- **Operator publish scripts**: `scripts/publish/preflight-rtm-promote.sh` and
  `scripts/publish/sync-staging-to-main.sh` run the same `gh run list --commit` check and fail
  fast before pushing or promoting.

`validate` is already a required status check on `develop`, so no new required check or ruleset
change is needed. Smoke reports are Actions artifacts, never committed files.

## Reports and quarantine

Playwright smoke runs write JSON fragments for the shared normalizer; shell-command suites
emit generic fragments with their logs. `run-smoke.sh` calls
`org-shared/scripts/testing/test-report/normalize.mjs` and `summary.mjs` and writes
`test-run-summary.json` plus a concise Markdown summary. Failures include stable
fingerprints, redacted messages, suite/test names, and relative report paths.

Quarantine entries live in `scripts/testing/quarantine.json` when needed (see
[TEST-TIERS.md](/org-shared/docs/testing/TEST-TIERS.md)). Smoke skips active quarantined
failures, reports them as quarantined, and fails on expired or invalid entries. Keep entries
short-lived (≤ 14 days) with a linked issue. Do not weaken a failing smoke test or quarantine
it to ship a release; fix it or move a flaky test out to nightly with a tracking issue.

## Adding a smoke test

1. Edit `scripts/testing/smoke-suite.json`.
   - Add a `command` suite for a shell command.
   - Add a `playwright` suite with `workspace`, `script`, optional `setup`, and explicit
     `specs`.
   - Add mobile flow ids to the `mobile` suite's `flows`; plan 05 owns the workflow that
     consumes them.
2. Keep the test deterministic with fixtures, no external network, and a short runtime. Keep
   the list explicit and curated; do not auto-grow it by duration.
3. Prefer one of the existing smoke specs when adding coverage to an existing flow; otherwise
   create a small spec under `apps/web/e2e/` or `apps/management-web/e2e/` and reference it in
   the manifest.
4. Do not edit `scripts/e2e-html-steps-reporter.ts` from smoke-gate work; the smoke runner asks
   Playwright's built-in `json` reporter for its normalized fragment alongside the HTML step
   report.
5. Run `npm run test:smoke` (or the focused local command) and verify the artifact paths and
   summary.
