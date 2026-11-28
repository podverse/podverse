**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Development index

`docs/development/DEVELOPMENT.md` is the short map of development docs. One bullet still points at `docs/development/release/`. Plan 10 merges the only file in that directory into `docs/operations/deploy/PUBLISH.md` and deletes it. Point the index at that page.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `docs/operations/deploy/` or `docs/development/CONTRIBUTING.md`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10

## Files

- docs/development/DEVELOPMENT.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. This page stays at `docs/development/DEVELOPMENT.md`. Do not add a file under `docs/development/release/`.

## Leave

Leave `## Core`, `## White-label / rebranding`, and every topic-folder bullet except `release`.

Do not retarget the mobile bullet. These paths stay, and this index should keep linking them:

- `docs/development/mobile/MOBILE-CHIP-TAP.md`
- `docs/development/mobile/MOBILE-IOS-CHIP-SWITCH.md`
- `docs/development/mobile/MOBILE-PERF-BASELINES.md`

`docs/operations/mobile/MOBILE-PG3-VERIFICATION-CHECKLIST.md` is deleted and has no successor. This index does not link it. Do not add a row for it.

The `env` bullet stays. That folder is the local-setup env page.

## Release bullet

In `## Topic folders`, replace this bullet:

```markdown
- [release](./release/)
```

with:

```markdown
- [PUBLISH.md](/docs/operations/deploy/PUBLISH.md) — staging builds, main promotion, GHCR tags
```

Do not also add `PRODUCTION-RELEASE.md` or `ALPHA-DEPLOYMENT.md` on this index. Those rows belong on `docs/operations/DOCS-OPERATIONS.md` (plan 224).
