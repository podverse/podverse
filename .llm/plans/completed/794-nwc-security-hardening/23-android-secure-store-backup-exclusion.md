# 23 — Keep SecureStore out of Android backup

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R17

## Runs after

22

## Problem

`apps/mobile/src/v4v/nwc/nwcSecretStore.ts` (about line 140) says Expo's SecureStore shared
preferences are already excluded from cloud backup and device transfer. That is false here:

- `expo-secure-store`'s config plugin writes those exclusions (`configureAndroidBackup`, default
  true), but it is not in the `plugins` list of `apps/mobile/app.config.ts`, and prebuild does not
  add it on its own.
- No source sets `allowBackup`, `fullBackupContent`, or `dataExtractionRules`, so Android's
  default backup applies.

The Keystore key does not travel with a backup, so a restored copy is normally unreadable. Still,
the claim must be true, and the encrypted values must not leave the device.

## Change

1. Add `['expo-secure-store', { configureAndroidBackup: true }]` to `plugins` in
   `apps/mobile/app.config.ts`. Read `mobile-expo-monorepo` and `mobile-fdroid-flavors` first.
2. Run prebuild for Android only into a temporary output, or inspect the plugin output another way,
   and confirm the manifest names backup rules that exclude the `SecureStore` shared preferences
   for both cloud backup and device transfer. If another plugin already sets backup rules, the
   Expo plugin warns and skips; in that case write a local plugin under `apps/mobile/plugins/`
   that merges the exclusions into the existing rules.
3. Do not set `allowBackup="false"` for the whole app unless step 2 cannot work; that would drop
   the user's other settings from backup. Report it to the operator instead.
4. Correct the comment in `nwcSecretStore.ts` to say what now enforces the exclusion.
5. Check the F-Droid build notes (`rg -l DRIFT apps/mobile`) for anything a plugin change needs.

## Files

- `apps/mobile/app.config.ts`
- `apps/mobile/src/v4v/nwc/nwcSecretStore.ts`
- `apps/mobile/plugins/` only if step 2 needs a merge plugin
- `apps/mobile/app.config.test.ts` (create or extend; find it with `rg -l "app.config" apps/mobile --glob '*.test.*'`)

## Tests

A unit test that loads the config and asserts `expo-secure-store` is in `plugins` with
`configureAndroidBackup: true`. The native rebuild and a backup check stay with the operator.

## Release scratchpad

Append: "On Android, the wallet connection is no longer included in phone backups or transfers.
Needs a native rebuild."
