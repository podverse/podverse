# 83 — Drop the duplicate Alby steps from the Nigiri guide

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/v4v/bitcoin/lnd/LOCAL-LIGHTNING.md`

## Tests

none

Documentation only. No unit, API integration, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

## Work

`LOCAL-V4V-TESTNET-WALKTHROUGH.md` is the short path for connecting Alby and sending a boost. `LOCAL-LIGHTNING.md` repeats those Alby steps under `## WebLN Wallet Configuration` / `### Alby`.

Keep the opening paragraph of `## WebLN Wallet Configuration`. It already points at the walkthrough for wallet setup and the LNAddress and keysend test paths.

Delete the whole `### Alby` subsection, including the second paragraph that points at the walkthrough again. Do not add a new subsection in its place.

Keep `### Alternative: Direct LND Testing` and every command under it. Do not rename that heading. `V4V-METABOOST-LNURL.md` links to `LOCAL-LIGHTNING.md#alternative-direct-lnd-testing`, and the walkthrough sends the reader here for the CLI payment commands. The heading text `### Alternative: Direct LND Testing` is what produces that anchor.

Do not edit Quick Start, the port table, Workflow, Troubleshooting, Make Targets, Nix / Makefile / config, File Locations, Updating Nigiri Version, or References.

## Leave

Do not edit `LOCAL-V4V-TESTNET-WALKTHROUGH.md`. It is already the short path for the boost task. Do not edit any other file under `docs/v4v/`.
