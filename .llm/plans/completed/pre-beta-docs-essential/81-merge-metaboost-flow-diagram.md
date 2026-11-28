# 81 — Merge the MetaBoost flow diagram into the LNURL guide

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md` (edit the `## Diagram` section only)
- `docs/v4v/bitcoin/lnd/V4V-BITCOIN-LN-SETUP-DIAGRAM.md` (edit the two links that name `V4V-METABOOST-FLOW.md`)
- `docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md` (delete)

## Tests

none

Documentation only. No unit, API integration, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

- `docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md` → merged into `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md` under `## Diagram`, then deleted

## Work

`V4V-METABOOST-FLOW.md` is one mermaid diagram and a title. `V4V-METABOOST-LNURL.md` already has a `## Diagram` section whose only job is to point at that file. Put the diagram on the LNURL page and delete the extra file.

In `V4V-METABOOST-LNURL.md`, replace the whole `## Diagram` section (the two sentences that link to `V4V-METABOOST-FLOW.md` and `V4V-BITCOIN-LN-SETUP-DIAGRAM.md`). Keep the heading `## Diagram`. Under it, in this order:

1. This sentence: This diagram shows how V4V and channel-level `<podcast:metaBoost standard="mbrss-v1">` data moves from RSS ingestion through Podverse parsing and storage, into API responses, and finally into the web boost flow with client-side calls to a MetaBoost server and Alby Sandbox.

2. This mermaid block, unchanged from `V4V-METABOOST-FLOW.md`:

```mermaid
flowchart TD
  Feed[RSS feed with channel-level podcast:metaBoost + podcast:value]
  Partytime[Partytime parser]
  Mapping[Parser mapping compat]
  Parser[Podverse parser ingest]
  ORM[ORM services]
  DB[(DB: channel_meta_boost)]
  API[API responses with channel values + channel metaBoost]
  Web[Web client boost flow]
  MetaBoostServer[MetaBoost server /boost]
  Alby[Alby Sandbox LNURL<br/>invoice endpoints]

  Feed --> Partytime --> Mapping --> Parser --> ORM --> DB
  DB --> API --> Web
  Web -->|POST /boost after largest split recipient succeeds| MetaBoostServer
  Web -->|LNURL invoice request| Alby
  Alby -->|invoice response| Web
```

3. This sentence, as a link to the setup diagram: For the full Bitcoin LN setup (Nix, Docker, test assets, parsing, web boost flow), see [V4V-BITCOIN-LN-SETUP-DIAGRAM.md](V4V-BITCOIN-LN-SETUP-DIAGRAM.md).

Do not change any other section of `V4V-METABOOST-LNURL.md`. A later plan shortens the setup sections on that page. Leave `## Local Lightning Network Setup`, `## Generate test assets (includes metaBoost + LNAddress + keysend)`, and `## Future production hardening (not implemented)` as they are.

In `V4V-BITCOIN-LN-SETUP-DIAGRAM.md`:

- In `## Parsing and storage`, replace the sentence that links to `V4V-METABOOST-FLOW.md` with: See [V4V-METABOOST-LNURL.md](V4V-METABOOST-LNURL.md#diagram) for the metaBoost-focused diagram.
- In `## References`, delete the bullet whose target is `V4V-METABOOST-FLOW.md`. Keep the existing bullet for `V4V-METABOOST-LNURL.md`. Do not add a second bullet for that page.

Do not change the mermaid blocks, the port table, or any other section of the setup diagram. The port table lists recipient REST ports 18081, 18082, and 18083, which `LOCAL-LIGHTNING.md` does not list. Leave that table.

Delete `docs/v4v/bitcoin/lnd/V4V-METABOOST-FLOW.md`.

After the edit, no file under `docs/v4v/` may link to `V4V-METABOOST-FLOW.md`.

## Leave

Do not edit `DOCS-V4V.md`, `LOCAL-LIGHTNING.md`, `LOCAL-V4V-TESTNET-WALKTHROUGH.md`, or `docs/v4v/boostbox/`.
