**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Workers env catalog: drop missing module paths

Keep `apps/workers/ENV.md`. The command-group table and the variable sections are the short path for which variables a worker command checks. Do not shorten those. Do not rename headings.

`## Important Notes` points at four `FACTORY.md` files (`podverse-orm`, `podverse-parser`, `podverse-external-services`, `podverse-notifications`). None of those files are in this repo. The variable sections of this page are the parameter list. Remove that bullet. Do not replace it with links to package directory docs.

## Rows

R2, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/workers/ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. The page stays at `apps/workers/ENV.md`.

## Edit

Delete the **Module dependencies** bullet under `## Important Notes`, including its four path lines and the blank line that follows the bullet. The section then reads:

```markdown
## Important Notes

- **Configuration building**: Environment variables are used to build configuration objects in `src/index.ts` that are passed to module factories.
```

Leave the Configuration building, Default values, and Conditional requirements bullets as they are. Leave "Adding new environment variables" as it is.

## Leave unchanged

Do not edit any other file. Do not edit `.cursor/skills/workers/SKILL.md`. Do not edit `docs/development/env/LOCAL-ENV-OVERRIDES.md`. Do not retarget the links already on this page (Add by RSS, logs, API env `#billing`, billing docs). Those targets exist. Area V updates a URL if one of them moves.

Do not open a GitHub issue. Do not change product code.
