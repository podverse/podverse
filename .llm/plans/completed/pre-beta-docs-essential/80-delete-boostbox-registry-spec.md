# 80 — Delete the Boostbox registry spec

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md` (delete)

## Tests

none

Documentation only. No unit, API integration, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

- `docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md` → deleted (no replacement page)

## Work

Delete `docs/v4v/boostbox/BOOSTBOX-REGISTRY-SPEC.md`.

That file is a registry-auth design for Boostbox: example registry URL, placeholder keys, and several alternate approaches, ending in a suggested path that is not built in this repo. Nothing under `docs/v4v/` links to it. `DOCS-V4V.md` does not mention it. No other markdown file links to `BOOSTBOX-REGISTRY-SPEC` or `docs/v4v/boostbox/`.

Do not edit any other file. `docs/v4v/bitcoin/lnd/LOCAL-LIGHTNING.md` says Boostbox uses port 8080 in the port-conflict section. That sentence is about the port, not this spec. Leave it.

Do not move the spec under `docs/proposals/`. Proposals stay as they are. Do not replace the spec with a pointer page.

## Leave

Leave every other file under `docs/v4v/`.
