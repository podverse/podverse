# 11 — NWC approval hardening

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R10, R11, R12, R13

## Runs after

10

## Problem

`isApprovalEvent` in `packages/v4v-btc-ln/src/nwcApproval.ts` accepts any verified kind 13194
event p-tagged to the app public key. Anyone who sees the approval link (shoulder, screen share,
a malicious relay, a clipboard reader) can publish one first and become "the wallet". The
controller then trusts the relays in that event (`relaysFromEvent`).

NIP-47 gives no way to prove the real wallet. This plan narrows the window and makes a race
visible instead of silent.

## Change

1. **Freshness.** Refuse an event whose `created_at` is earlier than the attempt start less a
   60-second skew, or more than 10 minutes in the future. Add the start time to the pending
   record if it is not already there, so `resume()` applies the same check.
2. **Conflict.** After the first valid event, keep listening for 3 seconds. If another valid
   event with a different wallet public key arrives, refuse the attempt, clear the pending
   record, and show a fixed error (new i18n key; follow `i18n-user-facing-strings`). The same
   key arriving twice is fine.
3. **Relays.** Accept only `wss://` relays from the event, at most 3, after de-duplicating. Keep
   `ws://` only when `allowInsecureRelay` is set (development). When no acceptable relay
   remains, use the relay the app listened on.
4. **State.** Keep the rule that a present `state` tag must match. Do not require it; wallets
   such as Alby Hub do not send it.
5. **Wallet identity.** After any connect, paste, or Alby Hub flow, the connected screen shows
   the wallet alias or Lightning address from `get_info`, and the first 8 and last 8 characters
   of the wallet public key. The public key is not a secret; never show or log the app secret.
   Find the screen with `rg -l connectWithUri apps/mobile/src/screens`.

## Files

- `packages/v4v-btc-ln/src/nwcApproval.ts` and its tests
- `apps/mobile/src/screens/v4v/NwcConnectScreen.tsx`
- The i18n files that hold the existing NWC strings (`rg -l nwc packages/i18n` or the mobile
  locale folder)

## Tests

- A stale event is refused; a fresh one is accepted; a far-future one is refused.
- Two keys within the window refuse the attempt and clear pending; the same key twice connects.
- `ws://` and more than 3 relays are filtered; with nothing left, the listening relay is used.
- Resume applies the freshness check from the stored start time.
- The connected screen shows the shortened wallet key and never the secret.

## Release scratchpad

Append to the branch scratchpad under `release-notes/scratchpad/`: "Connecting a wallet now
shows which wallet answered, and refuses the connection when two wallets answer at once."
