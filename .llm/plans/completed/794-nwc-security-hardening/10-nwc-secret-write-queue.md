# 10 — NWC secret write queue

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R5, R8, R9

## Runs after

Nothing in this set. Run first.

## Problem

`createNwcController` in `packages/v4v-btc-ln/src/nwcApproval.ts` writes to the store from
several flows at once: approval, paste, Alby Hub, resume, refresh, and disconnect. A finished
write checks `generation`. When the generation moved, `settleSecretWrite` captures the current
`connection` and the unsettled attempt, calls `store.clear()`, and writes back what it kept.

When write A settles while write B is still between `writeDisplay` and `writeConnection`:

- B's record has not reached `connection` yet, so A's clear wipes what B already wrote, and B
  then finishes with only some keys.
- A can write back a pending attempt that B already removed.

## Change

1. Run every store call (`readConnection`, `readPending`, `readDisplay`, `writeConnection`,
   `writePending`, `writeDisplay`, `deletePending`, `clear`) through one serial queue inside the
   controller. A call starts only after the previous call has finished or failed. A failed call
   does not stop the queue.
2. Decide what to keep at the moment the settle step runs in the queue, from the controller's
   state at that moment. Do not capture it earlier.
3. Disconnect changes memory first and at once: generation, attempt, operation, connection, and
   state. Only the store clear waits in the queue. A hung write must not delay the state change
   or `getPaymentProvider` returning null.
4. Save writes the connection before the display record, so a crash never leaves a display
   without a secret behind it. When reading, a display without a connection reads as not set up
   and is deleted.
5. Keep the public API of `createNwcController` the same, so `apps/mobile` does not change in
   this plan.

## Files

- `packages/v4v-btc-ln/src/nwcApproval.ts`
- `packages/v4v-btc-ln/src/nwcApproval.test.ts` (or the existing controller test file; find it
  with `rg -l createNwcController packages/v4v-btc-ln/src`)

## Tests

Use a memory store whose calls resolve only when the test releases them.

- Write A finishes after write B started: B's connection, display, and state survive; A's secret
  is gone.
- An older write finishing after a newer attempt deleted its pending does not write it back.
- Disconnect while a write hangs: state is not set up and `getPaymentProvider` is null before
  the write is released; after release, the store is empty.
- A failed write does not stop later calls.
- A display record with no connection reads as not set up and is deleted.
- Keep the existing tests "does not keep a pending secret when the write finishes after
  disconnect" and "keeps a newer connection when an older secret write finishes after it"
  passing.

Add the tests next to the controller. Do not run the suite. Plan 99 runs the gate. If a test you
add cannot be written because Vitest fails with `Cannot find module './rolldown-binding.wasi.cjs'`,
stop and tell the operator. That is a native binding mismatch in `node_modules`.

## Release scratchpad

None. This is an internal fix with no visible change.
