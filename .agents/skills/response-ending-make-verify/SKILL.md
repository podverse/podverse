---
name: response-ending-make-verify
description: Read when a change needs verification commands the agent could not run inside org-sandbox. The agent already ran lint, type-check, the narrow unit test, and supported narrow API integration/web E2E.
version: 1.3.0
---

# Response-ending verification commands

Use this skill when the reply needs a command the agent did not run.

## What the agent runs

Run lint, type-check, and the narrow unit test for the code this turn touched. Also run narrow
API integration and web/management-web Playwright E2E yourself inside `org-sandbox`, using the
repo make targets, whenever the container test stack supports it; do not defer those checks to
the operator by default. The image bakes Playwright Chromium and a pinned `playwright` CLI at
`/opt/ms-playwright` (`PLAYWRIGHT_BROWSERS_PATH`), and the test services use the host-owned
shared backing services and slot-isolated test DBs with no host Playwright browser or Docker
socket.

Hand off only genuinely operator-only checks: host hardware/devices and Maestro,
BrowserStack/cloud, secrets/credentials, or an environment gap outside the agent's control.
Report the exact missing capability instead of claiming operator-only. When a narrow check
cannot run because the sandbox image or consumer container test stack lacks support, treat that
as a setup gap to fix/report, not an automatic operator handoff.

The last **abcplan** prompt and every **abcrenovate** step run lint, type-check, build, and
`npm run test:unit`, plus supported narrow API integration and web/management-web E2E for
touched areas when the container test stack supports them.

The final operator block lists only genuinely operator-only or unsupported checks that were not
run (for example mobile Maestro on host devices). Omit lint, type-check, unit tests, and
supported API integration or web/management-web E2E the agent already ran. Put remaining
commands in a fenced `bash` block.

- Web UI (`apps/web/src`, `apps/management-web/src`, or `packages/ui` consumed by those apps):
  follow **ui-e2e-screenshot-report** for the narrowest `make e2e_test_*_report_spec` command.
  The hub is `.artifacts/e2e-reports/latest/index.html`.
- Mobile (`apps/mobile/src/**`, `apps/mobile/e2e/**`): follow **mobile-e2e-screenshots**. End
  with `npm run mobile:e2e:test -- <area>` and the paths under
  `.artifacts/mobile-e2e-reports/latest/`. Keep a leave-running Metro or API server out of
  that block. Tab names come from `org-shared/.vscode/terminals.json`.

## Completion health check (required)

At a safe completion point — immediately after editing always-on guidance, skills, rules,
`AGENTS.md`, or opencode instructions; after every push, open, or update of a PR before
reporting complete or handing off; and before marking a PR ready — check repo and PR health
yourself and fix agent-fixable failures while context is loaded:

- **Guidance:** after any always-on guidance, skill, rule, `AGENTS.md`, or opencode instruction
  change, run `node org-shared/agent-tools/guidance-inventory/check.mjs --name podverse`. Fix
  byte-budget and other check failures in the same change; keep always-on guidance under 4096
  bytes.
- **PR checks:** after pushing or updating a PR, run `gh pr checks <number>` or
  `gh pr view <number> --json statusCheckRollup`. Fix failing agent-fixable required checks
  (guidance, lint, type, test, label) while context is loaded. If truly blocked on CI or the
  operator, record the pending or failing check names and exact follow-up in the PR `## Handoff`
  section or top blocked line. Do not report done while a fixable required check is failing or
  a guidance check is unrun.
- **Repo state:** verify a clean worktree (`git status --short`), pushed commits, a current PR
  `## Handoff`, and no unrecorded open questions or operator steps before declaring complete.

This is normal safe agent work, not automatic invocation of `@abcrunbyagent`. `@abcarchive`
readiness checks stay read-only and operator-invoked; do not run `@abcarchive` automatically.

## Required response behavior

1. End with runnable verification commands in a fenced `bash` block only for checks the agent
   did not run. Exception: a COPY-PASTA prompt that is not the last in its set ends without one
   (§ Plan sets below).
2. Do not suggest direct Playwright execution (`npx playwright test ...`) for web E2E; use the
   `make` wrappers so seed/setup is included.
3. Do not suggest bare Maestro CLI for mobile E2E; use `npm run mobile:e2e:test` (npm-first workflow).
4. **E2E-affected changes (mandatory):** If the change affects E2E tests (web or mobile), run the
   exact focused check(s) the container supports; include only genuinely unrun focused commands
   in the response block with the exact missing capability.
5. Prefer feature-scoped screenshot report commands over full-suite commands.

## Command selection

- Web-only feature: `make e2e_test_web_report_spec SPEC=e2e/<web-spec>.spec.ts`
- Management-web-only feature: `make e2e_test_management_web_report_spec SPEC=e2e/<mgmt-spec>.spec.ts`
- Cross-app feature: `make e2e_test_report_scoped WEB_SPEC=e2e/<web-spec>.spec.ts MGMT_SPEC=e2e/<mgmt-spec>.spec.ts`
- Mobile feature: `npm run mobile:e2e:test -- <area>` mapping to `apps/mobile/e2e/<area>.yaml`
- Broad web regression: `make e2e_test_report`
- API-only change: `npm run test:e2e:api` or `make e2e_test_api`

Mobile operators also need Metro + E2E installs in other tabs when not already running — name
**Mobile E2E Metro** / **Mobile E2E iOS** / **Mobile E2E Android** / **Mobile E2E API** (see
**vscode-terminals-commands**) and point at [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md).

Do not default to an `all` suite. Use a full suite only when the change is structural, cross-cutting,
changes shared E2E infrastructure or fixtures, or cannot be meaningfully covered by focused flows.

## API gate

Web E2E commands **do not run** API integration tests by default. Only add API verification commands when the change affected API code.

## Unit test commands (repo root)

Follow **commands-from-monorepo-root** rule:

- **Full unit tier:** `npm run test:unit` (root orchestrator; do not use with `-w`)
- **Scoped workspace:** `npm run test -w <workspace>` — verify the workspace `package.json` defines `test`
- **Several workspaces:** `node scripts/ci/run-workspaces.mjs --script test --workspaces <paths…>`

**Never** suggest `npm run test:unit -w <workspace>` — that script name exists only at repo root.

## Plan sets: verification once, at the end

The operator does not test between COPY-PASTA prompts. They run everything after the set.

- **Intermediate prompts** (not the last) end with no verification block. Report the files
  changed, self-check results when the prompt ran one, any blocker, and anything a later prompt
  needs.
- **Writing a set:** the cumulative verification list lives once, in the last prompt or the
  Close section of `COPY-PASTA.md`. Numbered plans name the tests they add or update as part of
  the work, but carry no operator command block. Intermediate fences do not say "end with the
  operator verification commands".

## Copy-pasta final prompt (cumulative verification)

When you complete the **last** step in a plan set (`COPY-PASTA.md` / `00-EXECUTION-ORDER.md`):

1. Assume the operator ran every COPY-PASTA prompt back-to-back **without** running tests until this final step.
2. An **abcplan** last prompt already ran lint, type-check, build, `npm run test:unit`, and
   supported narrow API integration/web E2E. Start from the cumulative list in the last prompt
   or Close. Add any spec, Maestro flow, or test file the set created that the list misses
   (check `git status`). Older sets that put a **Verification** section in each numbered plan:
   merge those instead.
3. Run the supported narrow API integration and web/management-web E2E inside `org-sandbox` for
   the set's touched areas when the container test stack supports them. Merge only genuinely
   operator-only or unsupported checks into one fenced `bash` block: for example mobile Maestro,
   BrowserStack/cloud, or an exact missing sandbox/consumer capability. The last prompt runs
   lint, type-check, and unit for the workspaces the set touched, so those stay out of the
   block. For mobile API-backed sets, keep leave-running Metro and API out of that block.
4. Deduplicate commands. Order unsupported checks with API first, then web E2E, then mobile
   Maestro. Scoped before a full suite.

## Spec variables

`SPEC`, `WEB_SPEC`, `MGMT_SPEC` support comma-separated values. Mobile flows use comma-separated `<area>` names after `--`.
