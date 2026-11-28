# 82 — Name the Value4Value task pages on the index

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/v4v/DOCS-V4V.md`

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

`docs/v4v/DOCS-V4V.md` is the directory page. Its first payment-type bullet links to the folder `bitcoin/lnd/` instead of the page for each task. Replace only that bullet. Leave the Donate bullet and the mbrss-v1 bullet, except for the link fix in the Donate bullet below.

Replace the bullet that begins `**Bitcoin / Lightning (LND):**` with:

```markdown
- **Bitcoin / Lightning (LND):**
  - Send a boost on local regtest: [LOCAL-V4V-TESTNET-WALKTHROUGH.md](bitcoin/lnd/LOCAL-V4V-TESTNET-WALKTHROUGH.md)
  - Run and troubleshoot the Nigiri stack: [LOCAL-LIGHTNING.md](bitcoin/lnd/LOCAL-LIGHTNING.md)
  - MetaBoost, LNURL, and keysend behavior: [V4V-METABOOST-LNURL.md](bitcoin/lnd/V4V-METABOOST-LNURL.md)
  - Pipeline diagrams: [V4V-BITCOIN-LN-SETUP-DIAGRAM.md](bitcoin/lnd/V4V-BITCOIN-LN-SETUP-DIAGRAM.md)
```

Use those relative links. These files stay in `docs/v4v/bitcoin/lnd/`. Do not link `V4V-METABOOST-FLOW.md` or anything under `docs/v4v/boostbox/`.

In the Donate bullet, change the bare `` `apps/web/ENV.md` `` into a cross-tree link. The sentence stays. Only the path becomes a link:

See [apps/web/ENV.md](/apps/web/ENV.md) for `NEXT_PUBLIC_APP_VALUE_METABOOST_*` on `/donate`.

Do not edit `## Boostagram support status` or `## Left unchanged`. That status section is the short page for what this app stores and sends. Do not shorten it.

## Leave

Do not edit any file under `docs/v4v/bitcoin/` or `docs/v4v/boostbox/`.
