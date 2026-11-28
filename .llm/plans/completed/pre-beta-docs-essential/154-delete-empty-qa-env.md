**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Delete the empty QA env page

`tools/qa/ENV.md` is an empty file. Nothing in the repo links to it. It is not a variable catalog and not a task page. Delete it. Do not write a replacement page. QA tool docs stay with area U (`tools/qa/TOOLS-QA.md`), which does not link here.

## Rows

R2, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/qa/ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

- `tools/qa/ENV.md` → deleted, no replacement page

No inbound link in product docs, comments, or `.cursor/` points at this file. Area V has no URL to swap. Do not add a sentence about the deletion to `tools/qa/TOOLS-QA.md`.

## Edit

Delete `tools/qa/ENV.md`.

## Leave unchanged

Do not edit any other file. Do not edit `docs/development/env/LOCAL-ENV-OVERRIDES.md`. Do not edit `tools/qa/docs/faker/` (area P).

These catalogs were reviewed and stay, including their paths. This plan does not edit them:

- `apps/api/ENV.md` (plan 150 edits one note)
- `apps/web/ENV.md` (no edit; variable catalog and runtime-config lifecycle stay)
- `apps/workers/ENV.md` (plan 151 drops the missing module paths)
- `apps/management-api/ENV.md` (no edit; variable catalog stays)
- `apps/management-web/ENV.md` (plan 152 fixes two paths)
- `tools/web-perf/lighthouse/docker/env/ENV.md` (plan 153 fixes two template paths)

Do not open a GitHub issue. Do not change product code.
