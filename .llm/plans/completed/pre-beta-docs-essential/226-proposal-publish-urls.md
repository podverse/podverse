**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Proposal links to the publish page

Plan 10 merges `docs/development/release/STAGING-MAIN-PROMOTION.md` into `docs/operations/deploy/PUBLISH.md` and deletes the old file. Three proposal pages still link the old path. Replace the URL. Do not rewrite the sentence around it.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `docs/operations/deploy/PUBLISH.md` or `docs/operations/deploy/PRODUCTION-RELEASE.md`. Plan 10 already replaces the old path inside `PRODUCTION-RELEASE.md`.

## Rows

R1, R7, R8, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10

## Files

- docs/proposals/mobile/initial-decisions/DOCS-MOBILE.md
- docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md
- docs/proposals/mobile/_master-plan_/phase-1/details/155-workflow-mobile-production.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. These three files stay at these paths. This plan does not move or delete a page.

## URL only

In each file, change the link target from `/docs/development/release/STAGING-MAIN-PROMOTION.md` to `/docs/operations/deploy/PUBLISH.md`.

When the visible text is the old filename, change that visible text to `PUBLISH.md`. When the visible text is a description, leave the description.

- `docs/proposals/mobile/initial-decisions/DOCS-MOBILE.md`: the bullet "Staging/main promotion" keeps that label and the words "the server release flow mobile must coexist with." Change only the URL.
- `docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md`: the line `From [STAGING-MAIN-PROMOTION.md](/docs/development/release/STAGING-MAIN-PROMOTION.md):` becomes `From [PUBLISH.md](/docs/operations/deploy/PUBLISH.md):`. Do not edit the bullets under that line.
- `docs/proposals/mobile/_master-plan_/phase-1/details/155-workflow-mobile-production.md`: the bullet becomes `[PUBLISH.md](/docs/operations/deploy/PUBLISH.md) (contrast)`. Do not edit the `test -f` block under `## Verification`.

## Leave these mentions

These name the old page in prose and are not links. Do not edit them:

- `docs/proposals/mobile/_master-plan_/phase-1/001-MASTER-PLAN.md`
- `docs/proposals/mobile/_master-plan_/_draft-tracks/track-04-22.md`

Do not edit any other file under `docs/proposals/`.
