**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Delete the closed mobile PG-3 verification checklist

## Rows

R5, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md` (delete)

## Tests

none

## Release scratchpad

none

## Issue

none

## Change

Delete `docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md`. Do not replace it with a stub, a redirect, or a section in another file.

The page is a one-time check that phase-1 master-plan steps 5.14, 5.15, and 5.16 are marked done, plus a file-exists list for Track 4 and Track 5 artifacts. Those steps are already marked done in `docs/proposals/mobile/_master-plan_/phase-1/001-MASTER-PLAN.md`. Phase 1 is closed. No other file links to this checklist.

Its "npm-first mobile E2E" block is a second, worse copy of the verification task. It labels shells T1–T4 and starts E2E Metro with `npm run mobile:dev`. The page an operator opens for that task is `apps/mobile/e2e/HOW-TO-RUN.md` (area E). Do not copy any command from the checklist into the release runbook or into `docs/development/mobile/`.

After the delete, search the repo for `MOBILE-PG3-VERIFICATION-CHECKLIST`. The only hits should be this plan set. Do not edit a hit under `apps/mobile/APPS-MOBILE.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `docs/development/DEVELOPMENT.md`, `.cursor/`, or `docs/proposals/`. If a hit appears in one of those, stop and report the path. As of this plan there is no such hit.

## Leave in place

Do not edit any other file. These pages were read and stay because each is the short page for a real task:

- `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md` — ship a `.next` store binary. A separate plan corrects one stale paragraph in this file. Do not edit it here.
- `docs/operations/mobile/MOBILE-BETA-TESTER-ONBOARDING.md` — tester links and the "Podverse Next" / `com.podverse.app.next` identity. The runbook already points here. Do not fold it into the runbook.
- `docs/development/mobile/MOBILE-AUTO-DOWNLOAD.md` — how auto download decides, wakes, and transfers. One picture of that feature.
- `docs/development/mobile/MOBILE-PERF-BASELINES.md` — measured numbers and the trials that were not kept. Read this before a perf capture.
- `docs/development/mobile/MOBILE-CHIP-TAP.md` — why Home and Browse chip taps stalled, and the clear-on-tap fix.
- `docs/development/mobile/MOBILE-IOS-CHIP-SWITCH.md` — why a real iOS library still stalled, and the thumbnail path (device pixels and screen scale).

Links inside those six files already resolve. Do not restyle them.

## Moves

- `docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md` → deleted, no successor page
