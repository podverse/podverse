# 12 — Payment preimage proof

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R14, R15

## Runs after

11

## Problem

`sendLnaddressPayment` in `packages/v4v-btc-ln/src/payments.ts` checks the invoice before paying
(`checkBolt11InvoicePayable`), then trusts whatever the provider says. A fake NWC wallet (plan 11),
a broken one, or a hostile browser extension behind WebLN can report success without paying.
The boost sheet then posts a MetaBoost record for a payment that never happened.

A real invoice payment returns a preimage whose SHA-256 equals the invoice payment hash. Only
the payee and a payer who actually paid can produce it.

## Rails

This check is Lightning only. Keep it in `packages/v4v-btc-ln`. Do not add a preimage, a payment
hash, or `verified` to `packages/v4v-helpers` payment-method types. A later rail (dollars, a
stablecoin, Ethereum) adds its own proof beside this path. It does not pass through
`checkBolt11InvoicePayable`.

## Change

1. Teach the BOLT11 reader in `packages/v4v-btc-ln/src/bolt11Invoice.ts` to return the payment
   hash (tagged field `p`, 52 five-bit words, 32 bytes). An invoice without exactly one payment
   hash is not payable.
2. Have `payInvoice` on the provider contract return the preimage. NWC returns it in the
   `pay_invoice` result; WebLN returns `{ preimage }` from `sendPayment`.
3. After `payInvoice`, verify `sha256(hex preimage) === payment hash`, in constant time. A missing
   or wrong preimage is a failed payment with a fixed error code (for example
   `payment_unverified`) that never echoes the preimage or the invoice.
4. Keysend: the sender picks the preimage, so it proves nothing. Keep reporting keysend as the
   wallet reports it, and mark the result `verified: false` so callers can tell the two apart.
5. MetaBoost: in `apps/mobile/src/components/boost/useBoostSheetSend.ts` and the website boost
   flow (`rg -l largestSplitSucceeded apps/web/src`), post only when the largest split succeeded
   with a verified invoice payment or a reported keysend.
6. Update every provider: NWC, WebLN, the skipped provider, and test doubles.

## Files

- `packages/v4v-btc-ln/src/bolt11Invoice.ts`, `payments.ts`, `nwcPaymentProvider.ts`, and the
  provider type file (`rg -n "payInvoice" packages/v4v-btc-ln/src`)
- `apps/web/src/utils/value/webln.ts`
- `apps/mobile/src/components/boost/useBoostSheetSend.ts`
- The website boost send flow
- Tests next to each file

## Tests

- Payment hash read from a known invoice; an invoice with no payment hash is refused.
- Correct preimage: success. Wrong, missing, or malformed preimage: `payment_unverified`, and the
  error text holds no hex.
- Keysend result carries `verified: false`.
- MetaBoost is not posted after `payment_unverified`.

## Release scratchpad

Append: "A boost counts as paid only when the wallet returns proof of payment."
