**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# QA tools page becomes a short pointer

`tools/qa/TOOLS-QA.md` is only the heading `podverse-qa`. The convention requires the file. Replace that heading with a pointer to the faker spec. Do not delete the file.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/qa/TOOLS-QA.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue.

## Moves

none. The page stays at `tools/qa/TOOLS-QA.md`.

## Edit

Replace the whole file with:

```markdown
# QA tools

`tools/qa` is the `@podverse/qa` package. The tracked faker constants live in `src/faker/constants.ts`.

The generator spec is [docs/faker/00-index.md](docs/faker/00-index.md).
```

That link is the file list area P kept. Do not link `02-media-server.md`, `04-account-generators.md`, `05-feed-channel-generators.md`, or `06-item-generators.md`. Those files are not in the tree.

## Leave unchanged

Do not edit `tools/qa/docs/faker/`. Do not edit `tools/qa/src/`. Do not mention `tools/qa/ENV.md` (plan 154 deletes it; this page does not link it). Do not describe `npm run faker`. Do not edit `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, or `docs/proposals/`.
