# On-demand PR E2E

On-demand PR E2E lets a trusted Podverse org member request the smallest relevant set of
Playwright specs or mobile Maestro flows for a same-repo pull request. Local agents use the same
selector manifest and CLI before opening a PR. The policy lives in org-shared at
`org-shared/docs/testing/PR-ON-DEMAND-E2E.md`.

`/test` remains the static/smoke deploy gate. `/e2e` is a separate explicit command: it never
runs automatically on PR open or push, never runs the full suite or every device on demand, and
never satisfies the deploy smoke gate. The PR workflow, ephemeral environment lifecycle, sticky
comment, and provider invocation are implemented in plan 08b.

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
  explicit mobile ios hello-world api-health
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
bash scripts/mobile/e2e-test.sh --platform ios hello-world,api-health
```

Mobile local runs still need the setup and leave-running services in
[apps/mobile/e2e/HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md). Selected mobile flows can run
through the provider adapter when the operator has loaded temporary credentials.

## Command and authorization grammar

A command must be the entire trimmed PR comment. Comment text is parsed against this grammar and
never executed as shell.

| Comment                                                             | Behavior                                                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `/e2e plan`                                                         | Resolve the auto selection and post the selection or no-test reason. No stack starts. |
| `/e2e auto`                                                         | Resolve from changed files since the PR base, then run only when unambiguous.         |
| `/e2e web <apps/web/e2e/*.spec.ts> [spec...]`                       | Run the listed web spec selectors.                                                    |
| `/e2e management-web <apps/management-web/e2e/*.spec.ts> [spec...]` | Run the listed management-web spec selectors.                                         |
| `/e2e mobile <ios\|android> <flow-id> [flow-id...]`                 | Run the listed flows on one standard device for that platform.                        |

`/e2e` alone, unknown commands (including `/e2e full`), extra text, multiple lines, control
characters, shell metacharacters, path traversal, unknown suites, invalid paths/flows, and
over-cap commands are rejected.

Authorization inputs are checked server-side by the workflow before checkout or secret access:

- **Same-repo PR branch only.** Fork PRs get no provider keys or test secrets.
- **Active Podverse org membership.** The actor must be an active member of the configured
  Podverse org team or role.
- **Repo permission.** The actor must have `admin`, `maintain`, or `write` permission on the
  repository.
- Unauthorized comments are ignored or rejected without launching a job. Resolve `HEAD` and the PR
  base from the GitHub API, never from the comment. Keep one active run per PR and mark results
  stale if the head moves.

The parser/authorization helper is
[scripts/ci/pr-e2e-command.mjs](/scripts/ci/pr-e2e-command.mjs). It exports `parsePrE2eComment`,
`authorizePrE2E`, `evaluatePrE2EInvocation`, and `helpText`:

```bash
node scripts/ci/pr-e2e-command.mjs --help
node scripts/ci/pr-e2e-command.mjs parse --comment "/e2e plan"
node scripts/ci/pr-e2e-command.mjs authorize \
  --same-repo true --org-team-active true --permission write
```

The parser validates grammar and normalizes explicit selectors; the selector CLI performs
manifest/file/cap validation. `authorize` is a pure helper so tests and the workflow use the same
rules without making provider calls.

## Environment and demo contract

Every on-demand run starts a private, disposable environment on the runner:

- Start only what the selected suites need: a throwaway database, seeded API/web app, test-assets,
  and Metro/app build for mobile flows as needed.
- Use fixture-only seed data and one random per-run database/app secret. Never attach real user or
  production data.
- Expose only required endpoints through the provider's secure tunnel. Do not create a public
  preview ingress, and never point tests at alpha, beta, or production.
- Always tear down services, tunnels, and temporary secrets, including on failure and
  cancellation.

PR visibility uses one sticky comment with a hidden marker, updated in place. It shows the
resolved selection, suites/platforms/devices, commit SHA, pass/fail counts, duration, failure
links, workflow/run links, artifact links, and demo links. Generate a sanitized self-contained HTML
report/demo bundle plus downloaded screenshots/videos; an authenticated short-lived publisher is
optional with the Actions artifact as fallback. Keep artifacts fixture-only and public-safe,
redact secrets/tokens, never include raw environment dumps or long log dumps, and retain PR
artifacts for 14 days. Report fields and fingerprints follow the shared report contract from plan
02; do not commit reports.

## Guardrails and ownership

- Default web/management-web checks use local Playwright on the free Linux runner. Cloud browser
  sessions require an explicit selector and use the provider-neutral adapter from plan 05.
- Caps, one standard device per platform, one active run per PR, and cancellation of stale runs
  protect device-minutes and concurrency limits.
- Use least-privilege workflow permissions (`contents: read`, `pull-requests: write`, and
  `id-token: write` for required OpenBao loading), pin third-party actions by SHA, and load
  provider secrets through OpenBao. The protected GitHub environment `pr-e2e` is
  transition/fallback only; secret-bearing PR E2E work is not complete until OpenBao is live,
  available, and functional and the OpenBao path is verified.
- Workflow lifecycle, provider invocation, sticky comment publishing, demo bundle upload, and
  troubleshooting are added in plan 08b without duplicating the manifest mappings or device list.

## OpenBao completion gate

Any plan or PR here that handles provider or test secrets, including plan 08b and the workflow
that invokes the provider adapter, is not complete until OpenBao is live, available, and
functional and credentials load through OpenBao with short-lived OIDC tokens. A mock, sealed,
local-only, or deferred OpenBao does not satisfy completion; GitHub environment secrets are
transition/fallback only.
