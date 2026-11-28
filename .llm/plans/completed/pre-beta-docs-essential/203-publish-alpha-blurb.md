**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Publish script index matches the Docker Compose alpha page

Plan 10 leaves `docs/operations/deploy/ALPHA-DEPLOYMENT.md` as the Docker Compose alpha host. `scripts/publish/README.md` still describes that link as preprod and local alpha. Change that one description. The rest of the page is the script index and stays.

Do not run tests. Do not edit `docs/operations/deploy/`. Do not edit `release-notes/` except that this plan does not edit it at all. Do not edit `.cursor/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10

Plan 10 rewrites `ALPHA-DEPLOYMENT.md` in place. The path does not change. Do not start this plan before that rewrite is saved.

## Files

- `scripts/publish/README.md`

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

## Leave

These pages are already the short path. Do not rename them and do not edit them.

- `release-notes/mobile/README.md`
- `release-notes/web/README.md`

On `scripts/publish/README.md`, do not edit the script tables, the release-notes section, the scratchpad section, or the typical-flow commands. The `PUBLISH.md` and `PRODUCTION-RELEASE.md` bullets stay as they are.

## One sentence

In `## Documentation`, replace:

```markdown
- [ALPHA-DEPLOYMENT.md](/docs/operations/deploy/ALPHA-DEPLOYMENT.md) — preprod and local alpha
```

with:

```markdown
- [ALPHA-DEPLOYMENT.md](/docs/operations/deploy/ALPHA-DEPLOYMENT.md) — Docker Compose alpha host
```
