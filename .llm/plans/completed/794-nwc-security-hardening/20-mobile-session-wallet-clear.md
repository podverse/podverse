# 20 — Clear the wallet at every session edge

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R1, R2, R3, R4, R5

## Runs after

13

## Problem

In `apps/mobile/src/auth/AuthProvider.tsx`:

- `clearSession` runs `advanceAuthSessionGeneration()`, then `clearAllSecureTokens()`, then the
  Add by RSS clear, then `disconnectNwc()` and `clearNwcDeviceConnection()`. A crash after the
  token delete leaves the wallet secret with no session.
- `hydrateFromSecureStorage` sets `anonymous` and returns when there is no access token. It only
  calls `dropLegacyAlbyWalletSecrets()`, so an orphaned wallet survives.
- `setTokens` sets `authenticated` without clearing a wallet left from before. It is called by
  sign-in (`LoginScreen.tsx` twice, `loginWithMobileToken.ts`) and by token refresh
  (`authRequestWithRefresh.ts`).

## Change

1. **Sign-out.** In `clearSession`, right after `advanceAuthSessionGeneration()`, run
   `disconnectNwc()` and then `clearNwcDeviceConnection()`, before `clearAllSecureTokens()`. Each
   in its own try/catch so a wallet failure cannot keep the tokens. A failed wallet clear is
   retried once and then recorded with a fixed debug trace code (no secret text).
2. **Startup.** In `hydrateFromSecureStorage`, when there is no access token, clear the wallet
   (memory and store) before `setStatus('anonymous')`.
3. **Sign-in.** Add `replacingSession: true` to `SetTokensInput` in `AuthProvider.tsx`. When it
   is true, clear the wallet (memory, then store) before `rememberAccessToken`. The three sign-in
   callers pass `replacingSession: true`: both `setTokens` calls in `LoginScreen.tsx` and the one
   in `loginWithMobileToken.ts`. `authRequestWithRefresh.ts` omits it. A refresh must not clear
   the wallet. Do not infer sign-in from the current status.
4. **Settled before anonymous.** `clearSession` reaches `setStatus('anonymous')` only after the
   wallet clear finished. With plan 10, a write still hanging cannot bring the secret back; prove
   it with the test below.

## Files

- `apps/mobile/src/auth/AuthProvider.tsx`
- `apps/mobile/src/screens/auth/LoginScreen.tsx`
- `apps/mobile/src/auth/loginWithMobileToken.ts`
- `apps/mobile/src/v4v/nwc/nwcController.ts` only if a helper that clears memory and store
  together is needed
- `apps/mobile/src/auth/AuthProvider.test.tsx` (or the existing auth tests; `rg -l clearSession apps/mobile/src --glob '*.test.*'`)

## Tests

- Sign-out order: the wallet clear is called before the token clear (spy order).
- Token clear still runs when the wallet clear throws.
- Startup with no token and a stored wallet ends anonymous with an empty wallet store.
- Sign-in with a stored wallet ends authenticated with an empty wallet store.
- Token refresh keeps the wallet.
- A wallet save that finishes after sign-out leaves the store empty.

Add the tests. Do not run the suite. Plan 99 runs the gate.

## Release scratchpad

Append: "Signing out or signing in as a different person removes the connected wallet from
the phone."
