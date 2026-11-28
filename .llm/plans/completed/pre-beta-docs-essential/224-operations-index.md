**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Operations index

`docs/operations/DOCS-OPERATIONS.md` is the operations map. Remove the row for a page plan 20 deletes, correct the alpha row's purpose, and add the RTM page the index omits.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit files under `docs/operations/database/`, `docs/operations/deploy/`, or `docs/operations/observability/`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10, 20

Plan 20 merges `MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` into `MANAGEMENT-DATABASE-CONSOLE.md` and deletes the rollout file. Plan 10 makes `ALPHA-DEPLOYMENT.md` the Docker Compose alpha host. This plan only updates the index.

## Files

- docs/operations/DOCS-OPERATIONS.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. This page stays at `docs/operations/DOCS-OPERATIONS.md`.

## Leave

Leave `## Platform capabilities`, `### Observability`, `### Integrations`, `### Extensions`, `## Branding`, and `## Related` as they are.

Do not add `AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`. The runbook row `AGENT-ALERT-TRIAGE.md` stays the index row. The walkthrough stays linked from that runbook.

Do not add a mobile-release section. `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md` is unchanged and is not a row on this index today.

Keep the `INFRA-K8S.md` bullet under `## Related`. Do not add `infra/k8s/K8S.md`. Plan 200 deletes that file.

Match the existing table columns when you add or remove a row. Do not rewrap the other rows.

## Database

Delete the table row whose link is `database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` (purpose "Console rollout checklist").

Keep the `MANAGEMENT-DATABASE-CONSOLE.md` row. That page is the console task after plan 20.

No `.cursor/`, `AGENTS.md`, comment, or `docs/proposals/` link points at the rollout file. This index row is the only inbound link.

## Deploy and release

In the alpha row, change only the purpose cell from `Alpha/preprod Docker, CI, and local deploy` to `Docker Compose alpha host`. The link stays `deploy/ALPHA-DEPLOYMENT.md`.

After the `PUBLISH.md` row and before the `SECRETS.md` row, add:

```markdown
| [PRODUCTION-RELEASE.md](deploy/PRODUCTION-RELEASE.md) | RTM operator runbook |
```

Use the same column count as the other rows in that table. Do not copy the RTM scripts into this index.
