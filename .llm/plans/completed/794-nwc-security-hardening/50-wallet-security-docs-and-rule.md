# 50 — Wallet security docs and agent rule

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R26

## Runs after

41

## Change

1. Find the existing Value for Value or boost payment doc (`rg -l -i "webln|value for value" docs apps/mobile/docs apps/web/docs`).
   Add or update one section, following `documentation-conventions`, that states:
   - the security bar from `00-SUMMARY.md`
   - the wallet secret lifecycle on the phone: where it is stored, who owns it, every point
     that clears it (sign-out, sign-in, startup with no session, fresh install, owner mismatch)
   - what proves a payment (preimage for invoices; keysend is unverified)
   - the Lightning-only budget request and the per-rail confirmation. Other rails add their own
     limits later and do not inherit sats
   - accepted risks: NIP-04 fallback, the secret in JavaScript memory, keysend without proof, and
     a CSP if plan 32 was skipped; plus biometrics before paying as a later option
2. Add an agent rule so future work keeps the boundary. Read `llm-cursor-source` first to choose
   the right place and format. The rule says: the website never imports NWC code or stores NWC
   data; any new sign-in or account-switch path clears the wallet; any new payment path verifies
   the preimage; never log NWC values without `redactNwcSecretText`.
3. Fix the 786 completed plan note only if a doc links to its false Android backup claim.

## Files

- The doc found in step 1
- The rule file chosen in step 2

## Tests

None. Do not run the suite. Plan 99 runs the gate.

## Release scratchpad

None.
