**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# API env catalog: required-variable note

Keep `apps/api/ENV.md`. It is the variable catalog for the API. Do not shorten the variable list, the validation sample, or the "Adding New Environment Variables" checklist. Do not rename any heading. Inbound docs use `#email-configuration` and `#billing`.

Replace one sentence in `## Important Notes`. It says every value comes from `.env` and that all defaults were removed from `config/index.ts`. The same page documents code defaults for optional variables (rate limits, Podcast Index retry, stats caps). Required variables still have no fallback.

## Rows

R2, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/api/ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. The page stays at `apps/api/ENV.md`.

## Edit

In `## Important Notes`, replace this bullet only:

```markdown
- **No default values**: The application must 100% depend on values from the `.env` file. All defaults have been removed from `config/index.ts`.
```

with:

```markdown
- **Required variables have no fallback**: A required variable must be set in the environment. Do not add a fallback for one in `src/config/index.ts`. Where an optional variable has a code default, that default is stated on the variable above.
```

Leave the other three bullets in that section. Leave the "Adding New Environment Variables" steps, including the instruction to use `process.env.VAR_NAME!` for a new required variable.

## Leave unchanged

Do not edit any other file. Do not edit `docs/development/env/LOCAL-ENV-OVERRIDES.md`. Do not retarget links to billing, workers env, Add by RSS, logs, or popularity. Those targets exist. Other areas own those pages. Area V updates a URL if one of them moves.

Do not open a GitHub issue. Do not change product code.
