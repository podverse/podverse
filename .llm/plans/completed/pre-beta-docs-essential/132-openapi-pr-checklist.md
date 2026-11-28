**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/development/OPENAPI-PR-CHECKLIST.md`

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

- `docs/development/OPENAPI-PR-CHECKLIST.md` → deleted

Surviving pages for the same task, neither of which this plan edits:

- `docs/development/CONTRIBUTING.md` — heading "Required evidence in PR description" (area V owns this file)
- `.github/PULL_REQUEST_TEMPLATE.md` — heading "OpenAPI Evidence (Required For Route/Contract/Auth Changes)" (area L owns this file)
- `.cursor/rules/openapi-sync.mdc` — agent rule for the same checks. Do not edit it.

## Leave these owned files alone

- `docs/development/tooling/`
- `docs/development/security/NPM-AUDIT-ALLOWLIST.md`
- `docs/development/API-CLIENT-BOUNDARIES.md`

Do not edit `docs/development/DEVELOPMENT.md`, `docs/development/CONTRIBUTING.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, `.github/`, or `docs/proposals/`.

## What to do

Delete `docs/development/OPENAPI-PR-CHECKLIST.md`. Do not add a stub or a replacement page in `docs/development/`.

The checklist repeats three places that already state the task:

- CONTRIBUTING already lists the PR evidence: `openapi:check`, route parity (method+path, OpenAPI path+method, `operationId`), 401 vs 403 notes, and justification when a route change has no spec edit.
- The pull request template is the checklist a PR author fills, with the same evidence items and the merge-blocker note.
- `openapi-sync` is the rule agents follow when route, validator, or auth code changes: `operationId`, `security: []` for public operations, examples on mutating operations, and the same PR evidence.

The only lines that exist on the checklist and nowhere in those three are "Swagger UI docs load at `/api/v2/docs`" and "Postman import sanity check". Drop them with the file. Do not copy them into CONTRIBUTING, the pull request template, or the rule.

The one inbound doc link is `docs/development/CONTRIBUTING.md` line 137, the checkbox that says `see docs/development/OPENAPI-PR-CHECKLIST.md`. Area V replaces that path. This plan does not edit CONTRIBUTING.

No source comment and no workflow names this filename.
