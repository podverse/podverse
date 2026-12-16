# 24 — Wipe the wallet on a fresh iOS install

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R18

## Runs after

23

## Problem

iOS keeps keychain items after the app is deleted. A person who deletes Podverse expects the
wallet link to go with it; today a reinstall picks it back up. The items use
`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, so they do not leave the device, but they outlive the app.

## Change

1. Keep an install marker in storage that iOS deletes with the app (AsyncStorage, which this app
   already uses; `rg -n "AsyncStorage" apps/mobile/src/lib | head`).
2. At the start of `hydrateFromSecureStorage`, next to `dropLegacyAlbyWalletSecrets()`, read the
   marker. When it is missing, delete the three NWC keys (`v4v.nwc.connection`, `v4v.nwc.pending`,
   `v4v.nwc.display`), then write the marker. This runs before the controller loads.
3. When the marker read fails, do nothing and try again next launch. Never treat a read error as
   a fresh install.
4. Run on both platforms; on Android it is a no-op after a real uninstall and harmless otherwise.
5. Auth tokens are out of scope. Do not change how they survive a reinstall.

## Files

- `apps/mobile/src/v4v/nwc/nwcSecretStore.ts` (a `wipeWalletOnFreshInstall` helper) and tests
- `apps/mobile/src/auth/AuthProvider.tsx`

## Tests

- No marker: NWC keys deleted, marker written.
- Marker present: nothing deleted.
- Marker read throws: nothing deleted, no marker written.

## Release scratchpad

Append: "Deleting and reinstalling the app on iPhone removes the connected wallet."
