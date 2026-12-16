# 31 — Lint the website's secret boundary

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R22

## Runs after

30

## Problem

Nothing stops a later change from importing the NWC controller into `apps/web`, which would put a
wallet secret in the browser. The rule should fail lint, not rely on review.

## Change

1. In the root `eslint.config.mjs`, for `apps/web/**` files, add `no-restricted-imports`:
   - `@getalby/sdk` and `nostr-tools`, every path
   - from `@podverse/v4v-btc-ln`, the names `createNwcController`, `createNwcPaymentProvider`,
     `parseNwcConnectionString`, and any other NWC export (list them from the package index)
   Use a message that says the website pays only with WebLN.
2. Add `no-restricted-syntax` for `apps/web/**` that flags the string literals `podverse.nwc.`,
   `nostr+walletconnect`, and `nostr+walletauth`, with an exception for
   `apps/web/src/utils/value/clearStoredNwcBrowserSecrets.ts`.
3. If the repo keeps custom rules in `eslint-rules/`, follow that pattern instead of inline syntax
   selectors.
4. Do not run the production build. If any file under `apps/web` imports `@podverse/v4v-btc-ln`
   and that package's index exports NWC symbols, add a `@podverse/v4v-btc-ln/web` subpath with
   only what the website uses, and switch those imports to it. Read `org-packages-release` and
   `bundle-optimization` first. Plan 99 searches the build output for `walletconnect` and
   `NWCClient`.

## Files

- `eslint.config.mjs`
- `eslint-rules/` only if step 3 applies
- `packages/v4v-btc-ln/package.json` and a new entry file only if step 4 applies
- Website imports of `@podverse/v4v-btc-ln`, only if step 4 applies

## Tests

Add a lint fixture or rule test that shows each forbidden import and string fails and the
cleanup file passes. Do not run the suite. Plan 99 runs the gate.

## Release scratchpad

None.
