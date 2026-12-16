# 22 — Bind the stored wallet to its account

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R1, R7

## Runs after

21

## Problem

Plans 20 and 21 clear the wallet at each session edge. A future path that switches accounts
without passing those edges (a new sign-in screen, an account switcher, a test helper) would
bring the leak back. Binding the record to its owner makes the payment step check it every time.

## Change

1. When a connection is saved, store the owner account `id_text` with it, in the same secure
   store record as the connection (`apps/mobile/src/v4v/nwc/nwcSecretStore.ts`). Update the
   hex-64 guards: a record without an owner is invalid and is deleted on read. The feature has
   not shipped, so no migration is needed.
2. Give `createNwcController` a dependency that returns the current owner, or null. Wire it in
   `apps/mobile/src/v4v/nwc/nwcController.ts` from the account the app already holds. Use one
   source for the signed-in account id; do not read a JWT a second way.
3. `getPaymentProvider` returns null when the current owner is null or differs from the record.
   On a difference, also clear memory and store, and log a fixed debug trace code.
4. Saving needs a current owner; with none, refuse with `sign_in_required` (matches plan 21).
5. Refresh and `get_info` use the same check.

## Files

- `packages/v4v-btc-ln/src/nwcApproval.ts` (dependency and checks) and tests
- `apps/mobile/src/v4v/nwc/nwcSecretStore.ts` and tests
- `apps/mobile/src/v4v/nwc/nwcController.ts`

## Tests

- Saved with owner A, current owner A: provider returned.
- Current owner B or null: no provider, store cleared.
- Record without owner: deleted on read, state not set up.
- Save with no owner: refused, nothing stored.

## Release scratchpad

None beyond plan 20's entry.
