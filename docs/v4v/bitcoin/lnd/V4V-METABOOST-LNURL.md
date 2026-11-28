---
title: "V4V MetaBoost + LNURL (Local)"
---

# V4V MetaBoost + LNURL (Local)

This guide describes the local, end-to-end workflow for parsing `<podcast:metaBoost>`, storing it,
and sending boost messages with a MetaBoost server + WebLN (Alby or compatible). It also documents the
keysend bLIP-0010 fallback when metaBoost is absent, and the LNAddress behavior when messages are
not enabled.

For a concrete step-by-step from Nix activation through nuke/rebuild V4V, test asset generation,
navigating to a media page to boost, wallet configuration for testnet, and verification (including
separate test paths for LNAddress and Keysend), see [LOCAL-V4V-TESTNET-WALKTHROUGH.md](LOCAL-V4V-TESTNET-WALKTHROUGH.md).

## Diagram

This diagram shows how V4V and channel-level `<podcast:metaBoost standard="mbrss-v1">`
data moves from RSS ingestion through Podverse parsing and storage, into API responses, and
finally into the web boost flow with client-side calls to a MetaBoost server and Alby Sandbox.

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

For the full Bitcoin LN setup (Nix, Docker, test assets, parsing, web boost flow), see
[V4V-BITCOIN-LN-SETUP-DIAGRAM.md](V4V-BITCOIN-LN-SETUP-DIAGRAM.md).

## Reference docs

- `podcast:value` spec: https://github.com/Podcastindex-org/podcast-namespace/blob/b69056b0e86926581bbab426a80a7f9e6e647c1a/docs/examples/value/value.md
- bLIP-0010: https://github.com/Podcastindex-org/podcast-namespace/blob/b69056b0e86926581bbab426a80a7f9e6e647c1a/docs/examples/value/blip-0010.md
- RSS payment metadata: https://github.com/Podcastindex-org/podcast-namespace/blob/b69056b0e86926581bbab426a80a7f9e6e647c1a/docs/examples/value/metadata.md
- LNAddress: https://github.com/Podcastindex-org/podcast-namespace/blob/b69056b0e86926581bbab426a80a7f9e6e647c1a/docs/examples/value/lnaddress.md
- Value slugs: https://github.com/Podcastindex-org/podcast-namespace/blob/b69056b0e86926581bbab426a80a7f9e6e647c1a/docs/examples/value/valueslugs.txt

## Prerequisites

- MetaBoost server running at `http://localhost:8080`
- Podverse monorepo running locally
- Test assets server running (`npm run dev:test-assets`)
- WebLN-compatible wallet (Alby or similar)

**MetaBoost server (local):** Start any mbrss-v1-compatible metadata server on `http://localhost:8080`
before testing.

Notes:

- Lightning Address (LNURLp) resolution and invoice requests are implemented in `@podverse/v4v-btc-ln` using **LUD-16 only**: the app fetches `https://<domain>/.well-known/lnurlp/<user>` (or the same path over http for localhost). Invoice requests use the callback URL from the resolved details, so the Donate page and LNAddress flows work with any LUD-16-compliant provider (Strike, Alby, etc.).

## Local Lightning Network Setup

Local regtest payments use the Nigiri stack. Setup, ports, and troubleshooting are in
[LOCAL-LIGHTNING.md](LOCAL-LIGHTNING.md). The ordered path from a clean tree to a sent boost is
[LOCAL-V4V-TESTNET-WALKTHROUGH.md](LOCAL-V4V-TESTNET-WALKTHROUGH.md).

`make local_ln_up` writes `tools/test-assets/config/ln-recipients.local.json`. The test-asset
generator reads that file for `type="node"` and `type="lnaddress"` recipients.

## Manual Wallet Setup (Browser Testing)

For browser-based V4V testing, you need a WebLN-compatible wallet configured for regtest.
Wallet support for regtest varies, so verify your provider supports it or use the CLI
testing approach described in [LOCAL-LIGHTNING.md](LOCAL-LIGHTNING.md#alternative-direct-lnd-testing).

When `--add-fake-value-tags` is enabled, the generator uses `ln-recipients.local.json` for
`type="node"` and `type="lnaddress"` recipients. If the file is missing or invalid,
it falls back to built-in fake data.

## Supported recipient types

- `type="node"` for keysend (WebLN keysend)
- `type="lnaddress"` for LNAddress (LNURLp -> invoice)

## LNURLp vs WebLN responsibilities

- `@podverse/v4v-btc-ln` handles LNURLp lookups (LUD-16 only) and invoice requests for LNAddress payments.
- Keysend is performed through WebLN `keysend` for `type="node"` recipients, not via any external HTTP API.
- WebLN supports both `sendPayment` (invoice-based LNURL) and `keysend`; wallet support for keysend is required.
- `type="lnaddress"` is always a Lightning Address invoice (LUD-16, then `payInvoice`).
  `type="node"` is always keysend to that recipient's address. The send path does not switch a
  recipient from one method to the other, and it does not call `/.well-known/keysend/`.
- Web pays with a `BoostPaymentProvider` adapter around WebLN (`sendPayment` for invoices,
  `keysend` for nodes). A later provider implements the same two methods with its own client.

## Error handling and retries

- **LNURL details**: The app retries only on **429** (rate limit) and **5xx** (server errors).
- **LNURL invoice**: The app retries on **400**, **429**, and **5xx** (so "Recipient wallet error"
  and similar 400s may be retried). There are **2 total attempts** (1 retry). Each failed attempt
  is reported in real time on the boost form: first attempt as the raw error, then "Retry 2: …",
  and finally "Failed".
- **In-wallet failures**: Payment failure reasons (e.g. "RecipientRejected", 400 from the wallet
  or recipient) may not be available to the app if the WebLN provider only rejects the Promise
  when the user cancels; the boost form displays whatever the provider includes on rejection.

## MetaBoost tag format

MetaBoost is emitted at the channel level with a required `standard` attribute:

```xml
<channel>
  <podcast:metaBoost standard="mbrss-v1">https://api.metaboost.cc/v1/s/mbrss-v1/boost/JAyJS6QnNV/</podcast:metaBoost>
  <podcast:value type="lightning" method="keysend" suggested="0.00000005000">
    <podcast:valueRecipient ... />
  </podcast:value>
</channel>
```

Podverse currently supports `mbrss-v1` (BTC flow only). Unknown or unsupported `standard` values use
the standard V4V path without mbrss-v1 messaging.

## Generate test assets (includes metaBoost + LNAddress + keysend)

The test assets generator emits a channel-level `podcast:metaBoost standard="mbrss-v1"` URL and can mix
`lnaddress` and `node` recipients per value-tagged item (per-recipient randomization):

- metaBoost URL: `https://api.metaboost.cc/v1/s/mbrss-v1/boost/BtBwcc9mdz/`
- Each value set includes three recipients with splits `60`, `40`, and `1` (fee).
- Placeholder addresses are used for both recipient types.

Run the generator from
[LOCAL-V4V-TESTNET-WALKTHROUGH.md](LOCAL-V4V-TESTNET-WALKTHROUGH.md),
in the step that generates feeds and the step that populates the database.

## Parse and store metaBoost

1. Parse a feed (via `tools/test-assets` or ingest tooling).
2. Confirm `channel_meta_boost` rows exist in the DB (at most one row per channel, FK to `channel`,
   from channel-level `<podcast:metaBoost>` in the parsed feed).
3. Parsing generated assets is the official "seeding" step for local testing.

## MetaBoost (mbrss-v1) flow

When `<podcast:metaBoost standard="mbrss-v1">` is present:

1. Attempt recipient payments.
2. Determine whether the largest split recipient payment succeeded.
3. If it succeeded, POST the mbrss-v1 boost body to the URL from `<podcast:metaBoost standard="mbrss-v1">`.

## Keysend (bLIP-0010) fallback

When metaBoost is **not** present for a keysend recipient (`type="node"`), the client sends a
bLIP-0010 payload in the keysend TLV record **7629169**. The payload is a JSON object encoded
as UTF-8, using the fields documented in bLIP-0010 (guid/episode, action, sender info, and
value_msat_total/value_msat). A signed-in keysend with no MetaBoost post includes the typed
message and the sender name on that record when each value is non-empty, and omits each one
when it is empty. The record's `action` stays `boost`.

## Recipient split normalization

When determining how much to send per recipient, splits are normalized relative to a base of 100
and rounded down to the nearest integer (e.g., 60 + 40 + 1 is valid and normalized proportionally).

## LNAddress behavior when metaBoost is absent

When metaBoost is **not** present for LNAddress recipients (`type="lnaddress"`), boost messages are
disabled **for LNURL invoice flows**. The boost form shows a notice with a "More Info" link to
`/v4v/metaboost`, and the payment proceeds **without** any message metadata. A Lightning Address
invoice carries no bLIP record, with or without MetaBoost.

## Manual test checklist

- MetaBoost tag appears in generated RSS at channel level.
- Partytime parses `feed.metaBoost` and ingestion persists `channel_meta_boost` on the channel.
- API responses that include V4V data expose `channel_meta_boost` on the channel when the feed had metaBoost.
- Web UI shows per-recipient send status and amounts.
- mbrss-v1 post happens only when the largest split recipient payment succeeds.
- Keysend without metaBoost: bLIP-0010 record is attached (TLV 7629169), including the typed
  message and sender name when each is non-empty.
- LNAddress without metaBoost: notice shown; payments sent without message metadata and with no
  bLIP record.
- `/v4v/metaboost` page loads and explains requirements.
