# Nightly full E2E suite

Nightly E2E runs the complete Podverse automated suite on `develop` at **04:00
`America/Chicago`** when relevant changes landed since the last tested commit. It never blocks a
deploy and never adds a required PR status; the deploy-blocking smoke gate is separate and
documented in [SMOKE-GATE.md](/docs/testing/SMOKE-GATE.md).

- Workflow: `.github/workflows/nightly-e2e.yml`
- Change gate: `scripts/ci/nightly-change-gate.mjs` (fixture tests:
  `scripts/ci/nightly-change-gate.test.mjs`)
- Report contract: [TEST-REPORT-SCHEMA.md](/org-shared/docs/testing/TEST-REPORT-SCHEMA.md) and
  [TEST-REPORTING.md](/org-shared/docs/testing/TEST-REPORTING.md)

## Schedule, skip, and manual dispatch

GitHub Actions cron is UTC while `America/Chicago` observes daylight saving time. The workflow
has two crons (`0 9 * * *` and `0 10 * * *` UTC); `guard` continues only when
`TZ=America/Chicago date +%H` is `04`.

`workflow_dispatch` accepts `ref` (default `develop`) so an operator or agent can run any
branch/tag without waiting for the schedule. Manual dispatch always runs the full suite and
mobile jobs; it bypasses the change gate. A mobile runner still has to be enabled through the
repo variables below.

```bash
gh workflow run nightly-e2e.yml --ref develop
gh workflow run nightly-e2e.yml --ref develop -f ref=feature/example
```

`concurrency` allows one active run per workflow ref with `cancel-in-progress: false`. A
nightly failure does not change required PR statuses or block publish/promote; a red nightly is
an operational/triage signal, while a red smoke check blocks deploy.

## Change gate

The change gate runs only for scheduled events.

1. **Last tested commit.** Find the newest completed `nightly-e2e.yml` run on the same branch
   whose `web-api` (or `report`) job actually ran, from success or failure runs. Ignore
   `cancelled` runs, out-of-window runs, and change-gate-skipped runs (their suite jobs are
   skipped). If there is no prior tested commit, or the commit is missing/rewritten so `git
diff` fails, run the full suite (fail closed).
2. **Unchanged.** If `HEAD` equals the last tested commit, skip with reason `no-changes`.
3. **Docs-only.** Diff the last tested commit to `HEAD`. If every changed path matches
   `docs/**`, `**/*.md`, `.llm/**`, `.agents/**`, `.cursor/**`, `release-notes/**`, or
   `LICENSE`, skip with reason `docs-only`. Any code, config, workflow, script, lockfile, or
   unknown path runs.
4. **Mobile gate.** Compare against the last commit where mobile jobs actually ran (not
   skipped). Run iOS/Android jobs only when changed paths include mobile-relevant files:
   `apps/mobile/**`, `apps/api/**`, shared `packages/**`, `scripts/mobile/**`, mobile/E2E
   config, root package/lockfiles, or the nightly workflow. Docs-only and web-only changes
   (`apps/web/**`, `apps/management-web/**`, `apps/management-api/**`, `apps/workers/**`,
   `apps/mcp/**`) skip mobile jobs without starting the self-hosted runner or calling a device
   provider. Unknown or shared paths fail closed and run mobile.

A skipped run writes only a concise job summary with the reason, current SHA, and last tested
SHA. It uploads no test summary artifact and does not mark prior failures recovered.

Gate reasons in workflow outputs: `no-changes`, `docs-only`, `outside-window`,
`mobile-not-relevant`, `mobile-no-changes`, `mobile-runner-disabled`, `cloud-busy`, and
`cloud-busy-check-failed`.

## Jobs and reports

1. **`guard`** — checks the 04:00 Central window, applies the change gate, and exposes `ref`,
   `sha`, `run_suite`, `run_mobile`, `skip_reason`, baseline SHAs, and mobile runner mode.
   Downstream jobs do not start when `run_suite` is false. When `run_mobile` is true, the guard
   chooses the cloud adapter if `PODVERSE_MOBILE_CLOUD_ENABLED == 'true'`; otherwise it uses
   the self-hosted runner if `PODVERSE_MOBILE_E2E_ENABLED == 'true'`; otherwise mobile is
   skipped as `mobile-runner-disabled`. Before any stack or provider call in cloud mode, the
   guard asks the GitHub Actions API for active `nightly-e2e.yml`/`pr-e2e.yml` runs; if
   another CI cloud run is active it skips mobile as `cloud-busy` with zero BrowserStack calls
   (and skips as `cloud-busy-check-failed` if the API check itself fails).
2. **`web-api`** (GitHub-hosted `ubuntu-latest`) — installs root and mobile dependencies,
   builds packages, installs Playwright Chromium, then runs
   `scripts/ci/run-nightly-web-api.sh`:
   - root Vitest workspaces (with JSON fragments), mobile Vitest, and `make e2e_deps`;
   - API integration tests for `apps/api` and both `apps/management-api` configs;
   - web and management-web Playwright variants via the custom HTML reporter, which also
     writes a `playwright.json` sidecar for the normalizer;
   - logs, HTML/JSON reports, and the fragment manifest under
     `.artifacts/nightly/web-api`.
3. **`mobile`** fallback matrix (`mobile-ios`, `mobile-android`, one at a time) — runs on the
   self-hosted macOS runner label `podverse-mobile-e2e` when cloud mode is not enabled.
   `scripts/ci/run-nightly-mobile.sh` starts the mobile E2E API, test-assets, and Metro E2E
   services, waits for health checks, ensures the simulator/emulator and E2E build, runs
   `npm run mobile:e2e:test:all -- --platform <platform>`, copies the HTML report and failures,
   and always tears down via `scripts/ci/cleanup-nightly-services.sh` (processes and test
   containers). The phone suites are the nightly default; tablet and credential-dependent
   opt-in flows are not included.
4. **`mobile-cloud`** matrix (`mobile-cloud-ios`, `mobile-cloud-android`, one at a time) — runs
   on GitHub-hosted `ubuntu-latest` when cloud mode is enabled, with environment
   `nightly-e2e`, `id-token: write` for OpenBao OIDC, and job concurrency
   `podverse-ci-cloud-e2e` so nightly and manual PR cloud runs never overlap. It starts a
   disposable Postgres/API/test-assets/Metro stack, resolves a cached internal EAS dev-client
   binary for the current native fingerprint (downloading the EAS artifact and uploading to
   BrowserStack only when the upload cache is missing or expired), starts a unique
   `BrowserStackLocal` tunnel, and calls the provider-neutral
   `scripts/ci/device-cloud.mjs` adapter through
   `org-shared/scripts/testing/openbao-provider-wrapper.mjs`. Metro runs with
   `EXPO_NO_METRO_LAZY=1` and Maestro uses `TIMEOUT_SLOWEST=120000` for the cloud bundle
   download. The runner always tears down services/tunnel, downloads provider logs,
   screenshots, and video under `raw/`, writes `device-cloud-result.json`, writes the
   normalized `reports/mobile/failures.json` + `manifest.json`, and falls back to a synthetic
   failure fragment if the run dies before producing one. OpenBao address/role come from
   `vars.OPENBAO_ADDR`/`vars.OPENBAO_ROLE`; `BROWSERSTACK_*`/`EXPO_TOKEN` environment secrets
   are transition-only fallback.
5. **`report`** — downloads all `nightly-*` artifacts (normalizing a single flattened artifact
   back into its named directory when only web/API ran), runs
   `org-shared/scripts/testing/test-report/normalize.mjs` with `--tier full` and the collected
   Playwright, Vitest, and mobile-failures adapters, writes `test-run-summary.json` and
   `test-run-summary.md`, and appends the Markdown to `$GITHUB_STEP_SUMMARY`. Cloud and
   self-hosted mobile artifacts share the same `nightly-mobile-<platform>` name and fragment
   contract. It uploads the `nightly-report` artifact with the normalized summary and
   `manifest.json` listing artifact names, paths, and fragment paths. The report job fails only
   when report generation itself fails; test failures show up as a red suite job/workflow and
   in the normalized summary.

GitHub Actions is canonical: raw reports, screenshots, and logs are artifact attachments (30-day
retention), never committed to git. Report content is fixture-only public data; the normalizer
redacts secrets/tokens and bounds messages/stacks. Hermes triage (plan 06) reads the
`nightly-report` artifact through the GitHub App's Actions read token.

Artifacts:

| Artifact                 | Contents                                                                                          | Retention |
| ------------------------ | ------------------------------------------------------------------------------------------------- | --------- |
| `nightly-web-api`        | Playwright HTML + `playwright.json`, Vitest JSON, logs, manifest                                  | 30 days   |
| `nightly-mobile-ios`     | Mobile HTML report, `failures.json`, logs, manifest (cloud adds `device-cloud-result.json` + raw) | 30 days   |
| `nightly-mobile-android` | Mobile HTML report, `failures.json`, logs, manifest (cloud adds `device-cloud-result.json` + raw) | 30 days   |
| `nightly-report`         | `test-run-summary.json`, `test-run-summary.md`, `manifest.json`                                   | 30 days   |

## Local reproduction

Run from the Podverse root. These mirror the nightly jobs without any workflow-only state.

```bash
node --test scripts/ci/nightly-change-gate.test.mjs
node --test scripts/ci/device-cloud.test.mjs scripts/ci/providers/browserstack.test.mjs

npm run test:unit
npm --prefix apps/mobile run test

make e2e_deps
npm run test -w apps/api
npm run test -w apps/management-api
make e2e_test_report
```

For a single failing Playwright area, use the scoped report target:

```bash
make e2e_test_web_report_spec SPEC=apps/web/e2e/<spec>.spec.ts
make e2e_test_management_web_report_spec SPEC=apps/management-web/e2e/<spec>.spec.ts
```

Mobile full phone suites on a prepared Mac follow [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md)
and the same service order as `run-nightly-mobile.sh`:

```bash
make mobile_e2e_deps
npm run mobile:e2e:api:bg
npm run mobile:e2e:test-assets:bg
npm run mobile:dev:e2e
npm run mobile:e2e:ios
npm run mobile:e2e:android
npm run mobile:e2e:test:all -- --platform ios
npm run mobile:e2e:test:all -- --platform android
# Stop the managed API / test-assets / Metro and test containers when done:
bash scripts/ci/cleanup-nightly-services.sh --scope mobile
```

Local simulators/emulators remain the fast default for developers and coding agents. A local
BrowserStack run is explicit opt-in against a local ephemeral test stack, never the operator
workstation as a CI dependency and never alpha/beta/production. Use the provider-neutral
selection preview before a local cloud run:

```bash
node scripts/ci/device-cloud.mjs plan --platform ios --device-ref ios-standard --flow hello-world
node scripts/ci/device-cloud.mjs check-busy --repo podverse/podverse --runs-file /tmp/runs.json
```

## Internal EAS dev-client build lifecycle

`.github/workflows/mobile-internal-build.yml` is the weekly/manual workflow for cached
`internal` EAS dev-client binaries; `beta` and `production` store builds remain 100% manual-only.
The workflow runs on Monday 08:00 UTC and on manual `workflow_dispatch` (`force=true` bypasses
the cooldown only). Each platform runs sequentially under one concurrency group and one
attempt, with `EXPO_TOKEN` loaded from OpenBao `secret/ci/podverse/providers/expo` (key
`token`; repository/environment secret fallback is transition-only). Four hard guards run
before EAS:

1. **Native fingerprint gate:** compute the fingerprint with
   `@expo/fingerprint fingerprint:generate`; if a finished `internal` build matches it on EAS
   (`eas build:list --fingerprint-hash ...`), skip with 0 EAS builds.
2. **Pre-build static checks:** `npm run lint`, `npm run type-check`,
   `npm --prefix apps/mobile run test`, and
   `node scripts/mobile/check-eas-mobile-packages.mjs`.
3. **Single attempt:** one workflow concurrency group, one matrix platform at a time, no retry
   step or build retry.
4. **7-day per-platform cooldown:** inspect the newest finished `internal` EAS build per
   platform; skip unless `force=true` on manual dispatch.

The guard logic and app-upload cache helpers live in
`scripts/ci/mobile-internal-build.mjs`; their pure evaluation is covered by
`scripts/ci/device-cloud.test.mjs`.

## Runner and operator notes

- The self-hosted runner label `podverse-mobile-e2e` must exist on the operator Mac with Xcode,
  Android SDK/AVDs, Maestro, Docker, and a prepared checkout per
  [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md). Set
  `PODVERSE_MOBILE_E2E_ENABLED=true` to enable it as the fallback; set
  `PODVERSE_MOBILE_CLOUD_ENABLED=true` to choose the GitHub-hosted cloud adapter instead. Leave
  both unset to run only web/API nightly while still recording the mobile skip reason.
- Cloud mobile uses BrowserStack from
  `scripts/ci/device-cloud-manifest.json` (standard iOS/Android devices, provider capability
  metadata, and selection caps) and the adapter scripts:
  - `scripts/ci/device-cloud.mjs` (`plan`, `run`, `check-busy`) — provider-neutral orchestration
    and normalized `mobile-failures` fragments;
  - `scripts/ci/providers/browserstack.mjs` — the only module with BrowserStack env/API/tunnel
    shapes and artifact normalization;
  - `scripts/ci/run-nightly-mobile-cloud.sh` — cloud job service/tunnel/report lifecycle.
- Operator setup before live cloud runs: set `OPENBAO_ADDR`/`OPENBAO_ROLE` with OIDC read access
  to `secret/ci/podverse/providers/browserstack` (`username`, `access_key`) and
  `secret/ci/podverse/providers/expo` (`token` for EAS); set
  `PODVERSE_MOBILE_CLOUD_ENABLED=true`; create the protected `nightly-e2e` environment
  (transition-only `BROWSERSTACK_*`/`EXPO_TOKEN` secrets may remain as fallback until OpenBao
  is live and verified). Never paste credentials into logs/PRs/docs. The plan 05 OpenBao
  completion gate still applies: mock/deferred OpenBao does not satisfy completion.
- Do not call BrowserStack (or any vendor) for unchanged, docs-only, or mobile-irrelevant
  scheduled runs. The cloud job skips before starting a stack when another CI cloud run is
  active, and one CI cloud run at a time is enforced across `nightly-e2e.yml` and
  `pr-e2e.yml`. Mobile smoke joins the deploy gate only after at least one week of stable
  cloud runs; `/test` and publish/promotion gates stay unchanged until then.
- After a manual dispatch, download and inspect the normalized summary:

```bash
RUN_ID=$(gh run list --workflow nightly-e2e.yml --limit 1 --json databaseId --jq '.[0].databaseId')
gh run download "$RUN_ID" -n nightly-report -D /tmp/nightly-report
jq '{status, suites: [.suites[] | {id, status, counts}], failures: (.failures | length)}' \
  /tmp/nightly-report/reports/test-run-summary.json
cat /tmp/nightly-report/reports/test-run-summary.md
```
