# 41 — Confirm a large boost on the phone

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R25

## Runs after

40

## Settled

Confirm on the phone before a Lightning boost of 10,000 sats or more. The website already asks
through the WebLN extension, so this prompt is phone-only.

The threshold is per rail. Only `lightning` has one. A dollar, stablecoin, or Ethereum rail
returns none until that rail adds its own amount and unit. Do not compare those amounts to 10000.

## Change

1. Add `largeBoostConfirmation(rail: string)` next to the boost amount helpers. It returns
   `{ amount: 10000, unit: 'sat' }` when `rail` is `lightning`, and `null` otherwise.
2. In `useBoostSheetSend.ts`, when the current rail's confirmation is non-null and the entered
   amount is at or above `amount` in that same unit, show a confirmation before
   `getPaymentProvider()`. The words use the rail denomination from `boostRailDenominationKey`,
   not a hardcoded "sats" string in shared UI. Name the amount and the recipient. Cancel sends
   nothing. Follow `modal-layout-contract` and `screen-reader-accessibility`.
3. Do not add biometrics. Plan 50 records that as a later option.

## Files

- `apps/mobile/src/lib/boost/mobileBoostRecipients.ts`
- `apps/mobile/src/components/boost/useBoostSheetSend.ts`
- The boost sheet component, if the confirmation renders there
- Tests next to each; Maestro boost flow (`rg -l boost apps/mobile/e2e`) gains a large-amount
  cancel step

## Tests

- Lightning below 10000: pays without the prompt.
- Lightning at or above 10000: prompt shown; cancel never calls the provider; confirm pays once.
- Any other rail: `largeBoostConfirmation` returns null and the sheet does not prompt.

## Release scratchpad

Append: "Boosts of 10,000 sats or more ask you to confirm on the phone."
