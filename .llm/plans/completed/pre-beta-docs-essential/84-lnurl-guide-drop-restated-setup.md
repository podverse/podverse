# 84 — Drop restated setup from the LNURL guide

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

81

Plan 81 edits `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md` to inline the flow diagram. This plan edits the same file. Run it after 81 so the two edits are not applied at once.

## Files

- `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`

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

`V4V-METABOOST-LNURL.md` is the behavior page for MetaBoost, LNURL, and keysend. Three parts of it repeat another page or describe work that is not in the app. Shorten those parts. Do not shorten the behavior sections.

Do not edit `## Diagram`. After plan 81, that section holds the metaBoost flowchart. Leave the mermaid and the link to `V4V-BITCOIN-LN-SETUP-DIAGRAM.md`.

### `## Local Lightning Network Setup`

Replace the body of this section, including the `bash` block and the numbered list under "This automatically". Keep the heading. The new body is:

```markdown
Local regtest payments use the Nigiri stack. Setup, ports, and troubleshooting are in
[LOCAL-LIGHTNING.md](LOCAL-LIGHTNING.md). The ordered path from a clean tree to a sent boost is
[LOCAL-V4V-TESTNET-WALKTHROUGH.md](LOCAL-V4V-TESTNET-WALKTHROUGH.md).

`make local_ln_up` writes `tools/test-assets/config/ln-recipients.local.json`. The test-asset
generator reads that file for `type="node"` and `type="lnaddress"` recipients.
```

Leave the following `## Manual Wallet Setup (Browser Testing)` section as it is. It already points at `LOCAL-LIGHTNING.md#alternative-direct-lnd-testing` and does not repeat the Alby steps.

### `## Generate test assets (includes metaBoost + LNAddress + keysend)`

Keep the heading, the opening sentences, and the three bullets (metaBoost URL, splits `60` / `40` / `1`, placeholder addresses). Delete the `Commands` label and the `bash` block under it.

Where the command block was, add:

```markdown
Run the generator from
[LOCAL-V4V-TESTNET-WALKTHROUGH.md](LOCAL-V4V-TESTNET-WALKTHROUGH.md), in the step that generates
feeds and the step that populates the database.
```

### `## Future production hardening (not implemented)`

Delete this heading and both bullets under it. Those bullets name work that is not in the app. Nothing links to this heading.

## Leave

Leave these sections unchanged: Prerequisites, Supported recipient types, LNURLp vs WebLN responsibilities, Error handling and retries, MetaBoost tag format, Parse and store metaBoost, MetaBoost (mbrss-v1) flow, Keysend (bLIP-0010) fallback, Recipient split normalization, LNAddress behavior when metaBoost is absent, and Manual test checklist.

Do not edit `LOCAL-LIGHTNING.md`, `LOCAL-V4V-TESTNET-WALKTHROUGH.md`, `V4V-BITCOIN-LN-SETUP-DIAGRAM.md`, or `DOCS-V4V.md`.
