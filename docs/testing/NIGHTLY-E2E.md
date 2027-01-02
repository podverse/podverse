# Nightly full E2E suite

Nightly E2E runs the complete Podverse automated suite on `develop` at **04:00
`America/Chicago`** when relevant changes landed since the last tested commit. It never blocks a
deploy and never adds a required PR status; the deploy-blocking smoke gate is separate and
documented in [SMOKE-GATE.md](/docs/testing/SMOKE-GATE.md).

- Workflow: `.github/workflows/nightly-e2e.yml` (`workflow_dispatch` only)
- Scheduler and change gate: `org-shared/scripts/testing/nightly-e2e-scheduler.mjs` on the Air
  host; see [NIGHTLY-E2E-SCHEDULER.md](/org-shared/docs/testing/NIGHTLY-E2E-SCHEDULER.md)
- Device-cloud adapter: `scripts/ci/device-cloud.mjs`,
  `scripts/ci/providers/browserstack.mjs`, and `scripts/ci/device-cloud-manifest.json`
  (tests: `scripts/ci/device-cloud.test.mjs`, `scripts/ci/providers/browserstack.test.mjs`)
- Report contract: [TEST-REPORT-SCHEMA.md](/org-shared/docs/testing/TEST-REPORT-SCHEMA.md) and
  [TEST-REPORTING.md](/org-shared/docs/testing/TEST-REPORTING.md)

## Schedule, skip, and manual dispatch

The workflow is `workflow_dispatch`-only. The external Air host scheduler
(`org-shared/scripts/testing/nightly-e2e-scheduler.mjs`) evaluates 04:00 `America/Chicago`,
applies the change gate, and dispatches `develop` with `source=scheduler` only when relevant
changes exist. Skipped evaluations create no Actions run. Manual dispatch defaults to
`source=manual` and always runs the full suite.

`workflow_dispatch` accepts `ref` (default `develop`), `mode` (`full` default or `setup`),
`source` (`manual` default or `scheduler`), and `mobile` (`run` default or `skip`; honored only
for scheduler dispatches when no mobile-relevant paths changed). Manual `full` runs the full
suite and mobile jobs and does not require `PODVERSE_MOBILE_E2E_ENABLED` to skip. `setup` is a
fast initial-setup check only: it targets the workflow ref/default branch, skips the web/API suite jobs, `mobile`, `mobile-cloud`,
`cloud-gate`, and `report`, and runs a `setup-check` job that loads BrowserStack and Expo
credentials through OpenBao OIDC and validates their read-only provider API auth without
starting a stack or device run. Setup runs use a separate concurrency group from full runs and
do not affect the change gate's last-tested commit tracking. Use `setup` while debugging CI
plumbing, then run `full` after the setup checks pass.

```bash
gh workflow run nightly-e2e.yml --ref develop
gh workflow run nightly-e2e.yml --ref develop -f mode=setup
gh workflow run nightly-e2e.yml --ref develop -f ref=feature/example
```

`concurrency` allows one active run per workflow ref and mode with `cancel-in-progress: false`.
A nightly failure does not change required PR statuses or block publish/promote; a red nightly
is an operational/triage signal, while a red smoke check blocks deploy.

## Change gate

The change gate runs in the external Air host scheduler before dispatch, not in GitHub Actions.

1. **Last tested commit.** Find the newest completed `nightly-e2e.yml` run on the same branch
   whose split web/API suite jobs (`unit-tests`, `api-integration`, `web-e2e`,
   `web-variants-and-mgmt-e2e`) or `report` job actually ran, from success or failure runs. Ignore
   `cancelled` runs, guard-only runs, out-of-window runs, and change-gate-skipped runs (their
   suite jobs are skipped). If there is no prior tested commit, or the comparison fails, run the
   full suite (fail closed).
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

A skipped evaluation dispatches no workflow run, writes a concise scheduler log line with the
reason and baselines, uploads no test summary artifact, and does not mark prior failures
recovered.

Gate reasons in scheduler logs: `no-changes`, `docs-only`, `outside-window`,
`mobile-not-relevant`, and `mobile-no-changes`; the workflow's `prepare` job can still record
`mobile-runner-disabled` when no mobile runner is enabled.

## Jobs and reports

1. **`prepare`** — resolves the target ref/SHA and exposes `ref`, `sha`, `started_at`,
   `run_mobile`, `mobile_runner`, and `mobile_runner_enabled` for downstream jobs. It never
   schedules or change-gates; the external scheduler already dispatched only when needed.
   Mobile jobs also require the repo variable `PODVERSE_MOBILE_E2E_ENABLED == 'true'`; otherwise
   `prepare` records a clear skipped reason and web/API still runs.
2. **`setup-check`** (manual `mode=setup` only) — runs in the `nightly-e2e` environment with
   `id-token: write`, checks out the workflow-ref commit, and runs `scripts/ci/ci-setup-check.mjs`.
   When `OPENBAO_ADDR` is set and `OPENBAO_TAILSCALE_ENABLED == 'true'`, it first joins the
   tailnet through the SHA-pinned Tailscale Workload Identity Federation step. The script wraps
   `browserstack` and `expo` probes in the shared OpenBao provider wrapper, calls BrowserStack
   `plan.json` and Expo `auth/userInfo`, and prints only sanitized status. It starts no test stack
   or device run and is not an E2E test result.
3. **web/API suite jobs** (GitHub-hosted `ubuntu-latest`, run in parallel):
   - **`unit-tests`** — installs root and mobile dependencies, builds packages, then runs all
     workspace Vitest suites and mobile Vitest via `scripts/ci/run-nightly-web-api.sh unit`
     (no Docker DB or Playwright browser install). Uploads `nightly-unit`.
   - **`api-integration`** — installs root dependencies, builds packages, runs `make e2e_deps`
     and `make e2e_seed`, then runs `apps/api` and both `apps/management-api` integration suites
     via `scripts/ci/run-nightly-web-api.sh api-integration` (no Playwright install or mobile
     deps). Uploads `nightly-api-integration`.
   - **`web-e2e`** matrix (`web-e2e-shard-1` through `web-e2e-shard-4`) — each shard boots its
     own disposable DB, web seed, and servers, then runs the main web Playwright suite with
     `--shard=<n>/4` and `workers: 1` via `scripts/ci/run-nightly-web-api.sh web-e2e`. Uploads
     `nightly-web-e2e-shard-<n>`.
   - **`web-variants-and-mgmt-e2e`** — runs the 7 small web variant suites and both
     management-web suites via `scripts/ci/run-nightly-web-api.sh web-variants-mgmt`. Uploads
     `nightly-web-variants-mgmt`.
   - Playwright slices prebuild the needed API/sidecar/Next app artifacts once, then start
     variants with `E2E_SKIP_BUILD=1` and their own runtime env vars. They use the custom HTML
     reporter, which also writes a `playwright.json` sidecar for the normalizer. Nightly sets
     `E2E_STEP_SCREENSHOTS=false` and relies on Playwright `screenshot: 'only-on-failure'` and
     `trace: 'retain-on-failure'`; local report targets keep `E2E_STEP_SCREENSHOTS=true`.
4. **`mobile`** matrix (`mobile-ios`, `mobile-android`, one at a time) — the self-hosted
   fallback when the cloud runner is not enabled. It runs on the self-hosted macOS runner label
   `podverse-mobile-e2e`. `scripts/ci/run-nightly-mobile.sh` starts the mobile E2E API,
   test-assets, and Metro E2E services, waits for health checks, ensures the simulator/emulator
   and E2E build, runs `npm run mobile:e2e:test:all -- --platform <platform>`, copies the HTML
   report and failures, and always tears down via
   `scripts/ci/cleanup-nightly-services.sh` (processes and test containers). The phone suites
   are the nightly default; tablet and credential-dependent opt-in flows are not included.
5. **`cloud-gate`** — runs before any cloud stack or provider call when the cloud runner is
   selected. It uses the GitHub Actions API to check for an active `nightly-e2e.yml` or
   `on-demand-e2e.yml` run, guarded by a repository-wide concurrency group so simultaneous triggers
   cannot both pass. If another CI cloud run is active, the job writes `cloud-busy` to the job
   summary and skips the cloud mobile matrix with zero BrowserStack calls. A busy check failure
   fails closed rather than starting the provider.
6. **`mobile-cloud`** matrix (`mobile-cloud-ios`, `mobile-cloud-android`, up to two concurrently) — runs
   on GitHub-hosted `ubuntu-latest` in the `nightly-e2e` environment when
   `PODVERSE_MOBILE_E2E_CLOUD_ENABLED == 'true'` and the mobile change gate says mobile-relevant
   paths changed since the last mobile run. `scripts/ci/run-nightly-mobile-cloud.sh` resolves the
   native fingerprint and cached internal EAS binary, uploads the existing Maestro suite and
   phone flows through the provider-neutral adapter, starts a disposable Postgres/API/
   test-assets/Metro stack and a per-run `BrowserStackLocal` tunnel (`bs-local.com`), downloads
   screenshots/video/logs, always tears services/containers/tunnel down, and uploads the same
   `nightly-mobile-<platform>` artifact and `manifest.json` fragment layout as the fallback.
   Metro runs with `EXPO_NO_METRO_LAZY=1`, API base URLs use
   `http://bs-local.com:4230/api/v2`, and BrowserStack Maestro `TIMEOUT_SLOWEST` is raised to
   `120000` through `setEnvVariables`.
7. **`report`** — downloads all `nightly-*` artifacts (normalizing a single flattened artifact
   back into its named directory when only one suite artifact ran), runs
   `org-shared/scripts/testing/test-report/normalize.mjs` with `--tier full` and the collected
   Playwright, Vitest, and mobile-failures adapters, writes `test-run-summary.json` and
   `test-run-summary.md`, and appends the Markdown to `$GITHUB_STEP_SUMMARY`. Missing fragments
   from any split job or shard add a fallback failure suite. It uploads the
   `nightly-report` artifact with the normalized summary and `manifest.json` listing artifact
   names, paths, and fragment paths. The report job fails only when report generation itself
   fails; test failures show up as a red suite job/workflow and in the normalized summary.
   `cloud-busy` skips the mobile fallback so it does not create a false product failure.

GitHub Actions is canonical: raw reports, screenshots, and logs are artifact attachments (30-day
retention), never committed to git. Report content is fixture-only public data; the normalizer
redacts secrets/tokens and bounds messages/stacks. Hermes triage (plan 06) reads the
`nightly-report` artifact through the GitHub App's Actions read token.

Artifacts:

| Artifact                    | Contents                                                                                   | Retention |
| --------------------------- | ------------------------------------------------------------------------------------------ | --------- |
| `nightly-unit`              | Workspace + mobile Vitest JSON, logs, manifest                                             | 30 days   |
| `nightly-api-integration`   | API integration Vitest JSON, logs, manifest                                                | 30 days   |
| `nightly-web-e2e-shard-<n>` | Web shard Playwright HTML + `playwright.json`, logs, manifest                              | 30 days   |
| `nightly-web-variants-mgmt` | Web variant + management-web HTML/JSON reports, logs, manifest                             | 30 days   |
| `nightly-mobile-ios`        | Mobile HTML report, `failures.json`, logs, manifest (self-hosted or cloud + raw artifacts) | 30 days   |
| `nightly-mobile-android`    | Mobile HTML report, `failures.json`, logs, manifest (self-hosted or cloud + raw artifacts) | 30 days   |
| `nightly-report`            | `test-run-summary.json`, `test-run-summary.md`, `manifest.json`                            | 30 days   |

## Local reproduction

Run from the Podverse root. These mirror the nightly jobs without any workflow-only state.

```bash
node --test \
  scripts/ci/device-cloud.test.mjs \
  scripts/ci/providers/browserstack.test.mjs \
  scripts/ci/ci-setup-check.test.mjs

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

## Device-cloud mobile runs

The cloud path is provider-neutral: workflows and report policy speak in suites, platforms,
devices, flows, builds, sessions, artifacts, and summary fragments. Only
`scripts/ci/providers/browserstack.mjs` knows BrowserStack env names, API payloads, statuses,
plan shapes, artifact fields, and tunnel flags. `scripts/ci/device-cloud.mjs` exposes `plan`,
`run`, `cancel`, `fetch`, `normalize`, and `check-busy`; `normalize` converts fixture responses
to the shared report contract without a network call.

### Selecting the cloud runner

- Set repository variable `PODVERSE_MOBILE_E2E_CLOUD_ENABLED=true` to select the cloud mobile
  matrix. `PODVERSE_MOBILE_E2E_ENABLED=true` remains the self-hosted fallback; cloud takes
  precedence when both are set. With neither set, `prepare` skips mobile as
  `mobile-runner-disabled` and web/API still runs.
- Provider credentials load through the shared OpenBao wrapper
  (`org-shared/scripts/testing/openbao-provider-wrapper.mjs`) from
  `secret/ci/podverse/providers/browserstack` (`username` → `BROWSERSTACK_USERNAME`,
  `access_key` → `BROWSERSTACK_ACCESS_KEY`). EAS uses `secret/ci/podverse/providers/expo` key
  `token` → `EXPO_TOKEN`.
- Set repository variables `OPENBAO_ADDR` and `OPENBAO_ROLE` (the nightly role, optional
  `OPENBAO_AUDIENCE`) for GitHub OIDC loading. When `OPENBAO_TAILSCALE_ENABLED == 'true'` and
  `OPENBAO_ADDR` is set, jobs that load OpenBao credentials join the tailnet first via the
  SHA-pinned `tailscale/github-action` Workload Identity Federation step
  (`TS_OAUTH_CLIENT_ID`, `TS_AUDIENCE`, `tags: tag:ci-openbao`). When `OPENBAO_ADDR` is unset,
  the wrapper uses the existing environment as the transitional GitHub environment-secret
  fallback (`nightly-e2e` environment secrets `BROWSERSTACK_USERNAME`,
  `BROWSERSTACK_ACCESS_KEY`, `EXPO_TOKEN`); those fallback secrets are scoped to the credential
  and provider/EAS steps only, never job-level `env`. Fallback-only operation does not satisfy
  plan completion; OpenBao must be live, available, and functional with real/staging OIDC
  verification.

### Native fingerprint and app cache

`mobile-cloud` computes the platform fingerprint with
`eas fingerprint:generate --platform <platform> --build-profile internal --json
--non-interactive` and reuses an internal dev-client binary only when its native fingerprint
matches exactly. It first checks the cached BrowserStack app reference in
`.artifacts/device-cloud/app-cache/<platform>.json` (restored/saved with `actions/cache`); a
valid cache skips EAS download and BrowserStack upload until the upload expiry passes. On a
cache miss it selects the newest finished `internal` EAS build with an exact fingerprint match
and artifact, downloads it, and uploads it through `device-cloud run`; the returned app
reference/expiry is cached for the next run. A missing or mismatched fingerprint fails with an
explicit message telling the operator to run `mobile-internal-build.yml`; nightly never starts
an EAS build and never silently tests stale native code.

### Concurrency and cost

- At most one active CI cloud E2E run across `nightly-e2e.yml` and `on-demand-e2e.yml`; `cloud-gate`
  fails fast as `cloud-busy` (nightly) or updates the sticky PR comment (plan 08b) without
  starting a stack or calling BrowserStack. The repository-wide `podverse-ci-device-cloud`
  concurrency group closes the simultaneous-trigger race.
- iOS and Android run concurrently (`max-parallel: 2`) using at most two of the confirmed
  five BrowserStack parallels, reserving slots for local opt-in runs. Local
  `device-cloud.mjs run --local-opt-in` checks the provider plan before uploading and
  waits/retries up to 150 seconds before failing clearly if parallels are busy.
- Scheduled runs call BrowserStack only after the plan 04 mobile change gate selects mobile;
  unchanged, docs-only, and web-only nights make zero provider calls. Manual dispatch remains
  the explicit override and may target any ref.
- Cloud outage/provider/start failures are classified as `infra` failures in the normalized
  result (`errorType: infra`) instead of product test failures, so triage produces an infra
  handoff.
- A cloud render takes the same artifact layout and 30-day nightly retention; screenshots,
  video, logs, and command logs are under `raw/flows/` in the `nightly-mobile-<platform>`
  artifact. The adapter strips URL fragments and never logs credentials or raw provider bodies.

## Internal dev-client build workflow

`.github/workflows/mobile-internal-build.yml` maintains the cached `internal` `.next`
dev-client binaries without making store builds automatic:

- Triggers: weekly Monday 09:00 UTC schedule plus manual `workflow_dispatch` with `platform`
  (`both`, `ios`, `android`) and `force` (boolean, default false).
- `EXPO_TOKEN` is loaded from OpenBao `secret/ci/podverse/providers/expo` key `token` through
  the shared wrapper; `${{ secrets.EXPO_TOKEN }}` is a transitional fallback only. The workflow
  uses `vars.OPENBAO_MOBILE_INTERNAL_BUILD_ROLE || vars.OPENBAO_ROLE`, joins the tailnet via the
  Tailscale Workload Identity Federation step when enabled, pins `eas-cli@28.5.0`, and disables
  checkout credential persistence (`persist-credentials: false`).
- Guards, in order: (1) compute the native fingerprint and skip with zero EAS builds when the
  newest finished `internal` build matches it; (2) run pre-build static checks — `npm run lint`,
  `npm run type-check`, mobile unit tests, and `node scripts/mobile/check-eas-mobile-packages.mjs`;
  (3) start at most one EAS build per platform (`max-parallel: 1`, single concurrency group, no
  retries); (4) enforce a 7-day per-platform cooldown via finished `internal` builds unless the
  manual `force=true` input is passed. `force` bypasses only the cooldown, never a fingerprint
  match.
- `beta` and `production` store builds remain 100% manual through `scripts/mobile/eas-store.sh`;
  the workflow never submits to a store and never enables EAS Update.

## Local debug default

Local development and coding agents default to iOS Simulator and Android emulator with the
existing local stack in [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md); local Maestro is the
fast iteration path and no cloud provider is required. Local BrowserStack is an explicit opt-in
against a local ephemeral test stack, invoked through `scripts/ci/device-cloud.mjs run
--local-opt-in` (or `plan` first) with credentials loaded through the OpenBao wrapper. Do not
start cloud runs for unchanged, docs-only, or pure local iteration.

## Runner and operator notes

- The self-hosted runner label `podverse-mobile-e2e` must exist on the operator Mac with Xcode,
  Android SDK/AVDs, Maestro, Docker, and a prepared checkout per
  [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md). Set the repo variable
  `PODVERSE_MOBILE_E2E_ENABLED=true` to enable the self-hosted fallback; leave it unset and set
  `PODVERSE_MOBILE_E2E_CLOUD_ENABLED=true` for cloud mobile.
- Mobile smoke joins the deploy gate through its own cloud workflow only after at least one
  week of stable cloud mobile smoke runs. Until then `/test` and publish/promotion gates stay
  on the Linux smoke suite unchanged; a cloud outage is an infra handoff, not a product bug.
- Plan 08b's on-demand E2E chooses the same `device-cloud.mjs` interface and manifest
  targets; manual On-demand E2E runs never replace scheduled nightly or the deploy smoke gate.
- After a manual dispatch, download and inspect the normalized summary:

```bash
RUN_ID=$(gh run list --workflow nightly-e2e.yml --limit 1 --json databaseId --jq '.[0].databaseId')
gh run download "$RUN_ID" -n nightly-report -D /tmp/nightly-report
jq '{status, suites: [.suites[] | {id, status, counts}], failures: (.failures | length)}' \
  /tmp/nightly-report/reports/test-run-summary.json
cat /tmp/nightly-report/reports/test-run-summary.md
```
