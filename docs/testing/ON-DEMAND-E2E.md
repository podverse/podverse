# On-demand E2E

On-demand E2E lets a repository user with `admin`, `maintain`, or `write` permission
run the smallest relevant set of Playwright specs or mobile Maestro flows for a same-repo pull
request/branch. Local agents use the same selector manifest and CLI before opening a PR. The
policy lives in org-shared at `org-shared/docs/testing/ON-DEMAND-E2E.md`.

The workflow display name is **On-demand E2E**. Its workflow file is
`.github/workflows/on-demand-e2e.yml`; its environment, artifact names, hidden sticky marker,
and `podverse-ci-on-demand-e2e` OpenBao role use the matching `on-demand-e2e` names.

`/test` remains the static/smoke deploy gate. On-demand E2E runs only through explicit
manual GitHub Actions `workflow_dispatch` on the default branch (`develop`) with a PR/ref and narrow
selector/plan input: it never runs automatically on PR open or push, never uses `/e2e` PR
comments or `issue_comment`, never runs the full suite or every device on demand, and never
satisfies the deploy smoke gate.

The legacy `/e2e` comment parser (`scripts/ci/on-demand-e2e-command.mjs`) is retired for workflow use
and kept only as legacy 08a history/unit-tested code. The workflow in
[.github/workflows/on-demand-e2e.yml](/.github/workflows/on-demand-e2e.yml) invokes the selector CLI, not the
comment parser.

## Manifest and selector

The selector manifest is [scripts/testing/e2e-manifest.json](/scripts/testing/e2e-manifest.json).
It defines:

- Suite roots and smoke entries for `web`, `management-web`, and mobile Maestro flows.
- Documentation/non-code path patterns that resolve to a no-test reason.
- Areas keyed by changed-path globs and tags, each mapping to the minimum web specs,
  management-web specs, and mobile flow IDs for that area.
- Per-command selection caps (`webSpecs`, `managementWebSpecs`, `mobileFlowsPerPlatform`, and
  `totalSelectors`).
- References to device/browser entries in plan 05's `scripts/ci/device-cloud-manifest.json`.
  Actual devices, browsers, and provider capabilities come from that manifest, not a duplicate
  device list here. Mobile selection is limited to one standard device per platform.

The dependency-free selector CLI lives in org-shared at
`org-shared/scripts/testing/e2e-select.mjs`. It returns stable suite/platform/selector IDs only;
it does not allocate devices, start a stack, or call a provider.

```bash
# Auto-selection (or plan) from files changed since the PR base
git diff --name-only origin/develop... > /tmp/pr-changed.txt
node org-shared/scripts/testing/e2e-select.mjs \
  --manifest scripts/testing/e2e-manifest.json \
  plan --changed-files /tmp/pr-changed.txt

# Explicit narrow selections
node org-shared/scripts/testing/e2e-select.mjs \
  --manifest scripts/testing/e2e-manifest.json \
  explicit web apps/web/e2e/smoke.spec.ts
node org-shared/scripts/testing/e2e-select.mjs \
  --manifest scripts/testing/e2e-manifest.json \
  explicit mobile ios hello-world anonymous-more-chrome-journey
```

Add `--format text` for a readable summary. Use `--changed-file <path>` (repeatable) instead of
`--changed-files <file>`, or `--root <repo>` when validating explicit selectors outside the repo
root. `plan` and `auto` use the same resolution; `plan` is the no-run preview.

Selector outcomes:

- `selected`: suites/platforms/selectors are resolved and within caps.
- `no-tests`: empty changes (`no-changes`), documentation/non-code changes (`docs-only`), or
  no mapped tests. No provider is called.
- `needs-explicit`: an unmapped changed path, an ambiguous area, or a selection over a cap. It
  returns candidates only and requires an explicit narrow selector. Never silently fall back to
  the full suite.
- Explicit selectors are validated against the manifest roots and repository files. Unknown
  specs/flows, unsafe paths, unsupported suites/platforms, opt-in-only flows such as `tablet`,
  and over-cap selections are rejected.

### Running the selected tests locally

From the Podverse root, run only the selected selectors through the existing test commands:

```bash
make e2e_test_web_report_spec SPEC=apps/web/e2e/smoke.spec.ts
make e2e_test_management_web_report_spec SPEC=apps/management-web/e2e/smoke.spec.ts
bash scripts/mobile/e2e-test.sh --platform ios hello-world,anonymous-more-chrome-journey
```

Mobile local runs still need the setup and leave-running services in
[apps/mobile/e2e/HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md). Selected mobile flows can run
through the provider adapter when the operator has loaded temporary OpenBao credentials. Report
runs do not open a browser unless `E2E_OPEN_REPORT=1` (mobile local: `--open-report`), and
`E2E_STEP_SCREENSHOTS=false` skips web per-step screenshots in the report targets.

## Manual workflow inputs and authorization

[.github/workflows/on-demand-e2e.yml](/.github/workflows/on-demand-e2e.yml) uses `workflow_dispatch` only and
must be dispatched from the default branch (`develop`). It has three inputs:

| Input      | Required | Behavior                                                                                                                                                            |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pr`       | no       | Same-repo pull request number. The workflow resolves `HEAD` and the PR base from the GitHub API, not from caller-supplied SHA text.                                 |
| `ref`      | no       | Same-repo branch name. Used when no PR number is supplied; tags, pull refs, and raw SHAs are rejected.                                                              |
| `selector` | yes      | `plan`, `auto`, or a narrow explicit selector in 08a CLI tokens such as `web apps/web/e2e/smoke.spec.ts` or `mobile ios hello-world anonymous-more-chrome-journey`. |

Supply exactly one of `pr` or `ref`. Dispatch examples:

```bash
# Resolve the selection only (no stack, no provider call)
gh workflow run on-demand-e2e.yml --ref develop -f pr=<number> -f selector=plan

# Run the PR-diff selection when it is unambiguous
gh workflow run on-demand-e2e.yml --ref develop -f pr=<number> -f selector=auto

# Run a narrow explicit selection
gh workflow run on-demand-e2e.yml --ref develop -f pr=<number> \
  -f selector="web apps/web/e2e/smoke.spec.ts"
gh workflow run on-demand-e2e.yml --ref develop -f ref=feature/example \
  -f selector="mobile ios hello-world anonymous-more-chrome-journey"
```

- **No `/e2e` PR-comment trigger.** There is no `issue_comment` event, comment parser, or
  org-team comment-auth check. The legacy parser under `scripts/ci/on-demand-e2e-command.mjs` is not
  invoked by the workflow.
- **Repo permission.** GitHub only allows users with repo `admin`, `maintain`, or `write`
  permission to dispatch workflows. The workflow trusts that dispatch permission and enforces
  the same-repo input rule before checkout or secret access.
- **Same-repo only.** The resolver checks the PR head/base repository via the GitHub API and
  rejects fork PRs/refs with a short job-summary explanation. Fork PRs/refs get no provider keys
  or test secrets and never run the secret-bearing job.
- **One active run per PR/ref and one CI cloud run overall.** A repository-wide
  `podverse-ci-device-cloud` concurrency guard serializes the cloud busy check across
  `nightly-e2e.yml` and `on-demand-e2e.yml`. The run job also uses a per-PR/ref concurrency group.
  Before any stack or BrowserStack call, the workflow checks the GitHub Actions API for an
  active `nightly-e2e.yml` or `on-demand-e2e.yml` cloud run. If busy, it fails fast with zero provider
  calls and, when a PR number was supplied, updates the sticky comment with the reason and a
  link to the active run. It never silently queues multiple CI cloud runs. Local-only
  web/management-web selections (`run_mobile != 'true'`) skip this cloud busy gate and can run
  while a nightly cloud run is active.
- **Sticky report only when PR number supplied.** With a `pr` input, the workflow updates one
  sticky PR comment. With only a `ref`, the same result goes to the Actions job summary and
  artifacts. If the PR head moves before completion, the comment marks the result **stale**
  instead of implying it tested the new head.
- **No-test and plan outcomes.** `plan`, `no-tests` (`no-changes`, `docs-only`, or
  `no-mapped-tests`), `needs-explicit`, and rejected selectors make no stack or provider call;
  they write a clear job summary, artifact, and sticky comment (when a PR number was supplied).
  Ambiguous, unmapped, unknown, unsafe, or over-cap selections are rejected or return
  candidates; they never fall back to the full suite.

## Environment and demo contract

Every run that executes tests starts a private, disposable environment on a GitHub-hosted
`ubuntu-latest` runner:

- **Web/management-web:** local Playwright on the free Linux runner with a throwaway test
  Postgres/Valkey/Mailpit stack (`make e2e_deps`) and fixture seeds. Only the selected specs are
  passed to the matching Playwright config. Cloud web sessions are not used by default.
- **Mobile:** the plan 05 provider-neutral adapter (`scripts/ci/device-cloud.mjs` +
  `scripts/ci/providers/browserstack.mjs` + `scripts/ci/device-cloud-manifest.json`) runs only
  the selected Maestro flows on the standard manifest device for each selected platform. It
  starts the disposable Postgres/API/test-assets/Metro stack, verifies native fingerprint parity
  with the cached `internal` dev-client binary, re-uploads the binary to BrowserStack only when
  missing/expired, opens a per-run `BrowserStackLocal` tunnel with a unique `localIdentifier`,
  downloads screenshots/video/logs, and always tears down services, containers, and the tunnel.
  `on-demand-e2e.yml` never triggers `eas build`; if the PR changes native code so the fingerprint has
  no matching finished internal build, the run fails clearly instead of testing stale native
  code (run `mobile-internal-build.yml` first).
- **Fixture-only data:** keep one per-run random nonce/identifier, throwaway containers, and
  fixture-only seed data. Never attach real user or production data, never point at alpha,
  beta, or production, and never create public preview ingress.
- **Always clean up:** the runner script traps `EXIT`/`INT`/`TERM`, the workflow has an
  `if: always()` cleanup step, and the provider-neutral adapter closes the tunnel in `finally`.

When a PR number is supplied, one sticky comment with a hidden marker is updated in place. It
shows the resolved selection, suites/platforms/devices (or local Playwright browser), commit
SHA, pass/fail counts, duration, failure summaries, workflow/run links, artifact links, and
demo links. Without a PR number, the same result is written to the job summary and artifacts.

The demo bundle under the `on-demand-e2e-report` artifact contains a sanitized self-contained
`index.html`, copied screenshots/videos, the normalized summary, and `result.json`. Report
fields and fingerprints follow the shared report contract from plan 02. Reports contain
fixture-only public-safe data; secrets/tokens are redacted, raw logs and environment dumps are
not embedded, and report/provider text is treated as untrusted data.

### Artifacts and retention

| Artifact                | Contents                                                                              | Retention |
| ----------------------- | ------------------------------------------------------------------------------------- | --------- |
| `on-demand-e2e-context` | Resolved context, selection JSON/text, changed files                                  | 14 days   |
| `on-demand-e2e-busy`    | Busy-check result and active run metadata (when the gate ran)                         | 14 days   |
| `on-demand-e2e-run`     | Raw Playwright/mobile reports, screenshots/videos/logs, fragments, normalized summary | 14 days   |
| `on-demand-e2e-report`  | Sanitized HTML demo, assets, summary copies, `result.json`, manifest                  | 14 days   |

Nightly artifacts stay at 30 days; PR/cloud demo artifacts use 14-day retention.

### Optional demo publisher

Set repository variable `ON_DEMAND_E2E_DEMO_PUBLISHER_URL` to use an authenticated short-lived
publisher for the demo bundle; the token comes from the `on-demand-e2e` environment secret
`ON_DEMAND_E2E_DEMO_PUBLISHER_TOKEN` (store it in OpenBao and load it through the shared loader before
using the publisher as a permanent path). The publisher receives an authenticated multipart `POST` with a `manifest`
JSON part and `file` parts for `index.html`, assets, and summary files. A successful response
returns `{"url":"https://..."}`. When the variable is unset, the token is missing, or the
upload fails, the workflow falls back to linking the Actions artifact; it never fails the test
run just because the optional publisher is unavailable. Never commit or paste publisher
credentials.

## OpenBao, security, and fallback

- **OpenBao completion gate.** Provider/tunnel credentials load through the shared OpenBao
  wrapper (`org-shared/scripts/testing/openbao-provider-wrapper.mjs`) from
  `secret/ci/podverse/providers/browserstack` (`username`, `access_key`) and
  `secret/ci/podverse/providers/expo` (`token`) using GitHub OIDC. Repository variable
  `OPENBAO_ON_DEMAND_E2E_ROLE` selects the dedicated `podverse-ci-on-demand-e2e` role, falling back to
  `OPENBAO_ROLE` (`podverse-ci-nightly`) when unset; keep `OPENBAO_ADDR` repo-wide and optional
  `OPENBAO_AUDIENCE`. When `OPENBAO_TAILSCALE_ENABLED == 'true'`, mobile runs join the tailnet
  before credential loading through the SHA-pinned `tailscale/github-action` Workload Identity
  Federation step (`TS_OAUTH_CLIENT_ID`, `TS_AUDIENCE`, `tags: tag:ci-openbao`). The dedicated
  `podverse-ci-on-demand-e2e` JWT role is bound to `refs/heads/develop` with
  `podverse/podverse/.github/workflows/on-demand-e2e.yml@refs/heads/develop` in
  `bound_claims.workflow_ref`; its policy is limited to exact read paths for the BrowserStack
  and Expo provider secrets (plus `on-demand-e2e/*`). Mobile fingerprinting pins `eas-cli@28.5.0`, and
  checkouts set `persist-credentials: false`. A mock, sealed, or deferred OpenBao does not
  satisfy completion; see [OPENBAO-CI-SECRETS.md](/org-shared/docs/testing/OPENBAO-CI-SECRETS.md).
- **Transition fallback.** Until OpenBao is live, available, and functional, the protected
  GitHub environment `on-demand-e2e` (restricted to the default branch `develop`) may hold transition
  secrets `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`, `EXPO_TOKEN`, and optionally
  `ON_DEMAND_E2E_DEMO_PUBLISHER_TOKEN`. The workflow checks this configuration only for mobile runs;
  web-only local Playwright runs need no provider secrets. Fallback-only operation does not
  satisfy plan completion.
- **Least privilege.** Workflow permissions are `contents: read`; the run job adds
  `id-token: write` for OpenBao OIDC; the resolve job reads pull requests; the gate job reads
  actions; the comment job adds `pull-requests: write` only for sticky PR reporting. Third-party
  actions are pinned by commit SHA, and no `issue_comment` permission/event is used.
- **Redaction.** Report/comment/demo builders import the shared plan 02 redaction module and
  never include raw environment dumps, long log dumps, or secrets. Never print credentials or
  echo command arguments containing secrets.
- `/test` and publish/promotion gates remain plan 03 and are never satisfied by manual On-demand E2E runs.
  Mobile smoke joins the deploy gate only after at least one week of stable cloud runs.

## Troubleshooting

| Symptom                                                     | Cause and action                                                                                                                                                                                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job rejected at resolve with `fork-pr`/`unknown-ref`        | Only same-repo PRs and branches from the default-branch workflow can run with secrets. Re-dispatch with a same-repo PR number or branch.                                                                                                              |
| Resolve shows `needs-explicit`                              | Changed paths are unmapped/ambiguous or exceed caps. Choose one of the printed candidates with `selector="web ..."` or `selector="mobile ios ..."`; never run the full suite on demand.                                                               |
| Resolve shows `no-tests` (`docs-only`, `no-changes`)        | Nothing runnable changed; no stack or provider was started. Use an explicit selector if you intentionally want a specific check.                                                                                                                      |
| Sticky comment says `skipped (cloud busy)`                  | A `nightly-e2e.yml` or `on-demand-e2e.yml` cloud run is active. Wait for it to finish (link is in the comment) and dispatch again.                                                                                                                    |
| `OPENBAO_ROLE must be set` or missing credential errors     | Configure repo variables `OPENBAO_ADDR`/`OPENBAO_ROLE` (optionally `OPENBAO_ON_DEMAND_E2E_ROLE`) and role/policy access, or, transition-only, populate the `on-demand-e2e` environment secrets and ensure the environment is restricted to `develop`. |
| `No finished internal EAS build matches native fingerprint` | The PR changed native code or the internal dev client expired. Run/dispatch `mobile-internal-build.yml`, wait for the internal build, then re-dispatch on-demand E2E. `on-demand-e2e.yml` never builds EAS.                                           |
| Mobile run says the BrowserStack app is expired/missing     | The provider adapter re-uploads the binary when the cache/upload is expired. Confirm the fingerprint step passed and `BrowserStackLocal` downloaded; otherwise re-run after checking provider limits.                                                 |
| `on-demand-e2e` environment waiting/blocked                 | The protected environment must allow `develop`. Confirm its deployment branch policy and secret names; never broaden it to feature branches or forks.                                                                                                 |
| Sticky comment says **Stale result**                        | The PR head moved after the run started. Re-dispatch after the latest push; the stale comment reports the commit that was actually tested.                                                                                                            |
| Demo link points at Actions artifacts                       | `ON_DEMAND_E2E_DEMO_PUBLISHER_URL`/`ON_DEMAND_E2E_DEMO_PUBLISHER_TOKEN` are unset or the optional publisher failed; download `on-demand-e2e-report` from the workflow run.                                                                            |
| Report normalization failed                                 | Check the `on-demand-e2e-run` artifact and run logs for `normalize.log`; report fragments follow plan 02 and must be valid JSON.                                                                                                                      |
| Branch protection still requires `/test`                    | Expected: on-demand E2E is on-demand verification only and never replaces the deploy smoke gate.                                                                                                                                                      |
