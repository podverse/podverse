# 40 — Ask the wallet for a default budget

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R24

## Runs after

32

## Settled

Lightning NWC only. Ask the wallet for 50,000 sats per month. The wallet shows it and the person
can change it there. Podverse does not store or enforce the number.

This does not set a budget for dollars, stablecoins, Ethereum, PayPal, or any later rail. NWC
speaks sats. Those rails will add their own connect-time limit, in their own unit, inside their
own package. Do not put this number on `BOOST_PAYMENT_METHODS` or anywhere in
`packages/v4v-helpers`.

## Change

1. In `packages/v4v-btc-ln/src/nwcApproval.ts`, add `nwcConnectBudget()` returning
   `{ amountSats: 50000, renewal: 'monthly' }`. Nothing outside this package imports it.
2. Alby Hub link: add `max_amount` (sats) and `budget_renewal` (`monthly`), per Alby Hub's
   `/apps/new` parameters.
3. Wallet auth link (`nostr+walletauth://`): add the budget in the form NIP-47 wallet auth defines.
   Confirm the unit against the NIP-47 text and Alby's wallet-auth implementation before writing
   it. Use sats in the link only when that is the unit those documents specify; convert from
   `amountSats` when they specify millisatoshis.
4. Keep the request permissions (`pay_invoice`, `pay_keysend`, `get_info`, and `get_balance` if
   used) as narrow as today. Do not add `make_invoice` or `list_transactions`.
5. Show one line on the phone connect screen: "Your wallet will ask you to approve a monthly
   limit. You can change it in your wallet." Use i18n. Do not show a dollar amount.

## Files

- `packages/v4v-btc-ln/src/nwcApproval.ts` and its link tests
- `apps/mobile/src/screens/v4v/NwcConnectScreen.tsx`
- i18n files

## Tests

The built Alby Hub and wallet auth links include the budget and period; the permission list is
unchanged.

## Release scratchpad

Append: "Connecting a wallet now asks for a 50,000 sat monthly limit, which you can change in
your wallet."
