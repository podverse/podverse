**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 10 — Free-software Android identity (`com.podverse.fdroid`)

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R1, R7, R21

## Runs after

none

## Goal

One explicit build variable selects the free-software Android build. When it is set, Expo
prebuild produces an Android project whose application id is `com.podverse.fdroid` (the v4 F-Droid
id) and whose `versionCode` is above v4's published `105004`. When it is unset, every build is
exactly what it is today: Android `com.podverse.app.next`, iOS `com.podverse.app.next`, no
`versionCode` in config (EAS remote versioning keeps working).

There is no `.next` or `.foss` F-Droid id anywhere. F-Droid has no internal-testing track, so
there is nothing to isolate a side-by-side id for.

## Decisions (settled; transcribe, do not reopen)

- **Variable:** `MOBILE_ANDROID_FLAVOR`. Not `EXPO_PUBLIC_*`: only `app.config.ts` and Gradle-time
  autolinking read it, never the JS bundle. Values: unset or empty → `play`; `play` → `play`;
  `foss` → `foss`; anything else throws with the message
  `MOBILE_ANDROID_FLAVOR must be "play" or "foss" (got "<value>").`
- **Why not key off the push provider:** a developer may run a UnifiedPush dev build on
  `com.podverse.app.next`. The id must change only when someone asks for the free-software build.
- **Env consistency is enforced, not forced.** `EXPO_PUBLIC_*` values are inlined into the JS
  bundle by Metro, so `app.config.ts` cannot correct them. When the flavor is `foss`,
  `app.config.ts` throws unless `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER` is `unifiedpush` and
  `EXPO_PUBLIC_MOBILE_BILLING` is `unavailable`. Message:
  `MOBILE_ANDROID_FLAVOR=foss needs EXPO_PUBLIC_MOBILE_PUSH_PROVIDER="unifiedpush" and EXPO_PUBLIC_MOBILE_BILLING="unavailable".`
- **Autolinking backstop.** `react-native.config.js` runs at Gradle time without `app.config.ts`.
  So `fossNativeModules.js` treats flavor `foss` as "no Firebase, no `expo-iap`" on its own,
  whatever the push and billing values say.
- **`versionCode` for `foss`:** derived from `apps/mobile/package.json` `version`
  (`major.minor.patch`, digits only): `major * 1000000 + minor * 1000 + patch`. `5.6.0` →
  `5006000`. Throw when the version is not plain `N.N.N`, when minor or patch is above 999, when
  the result is not greater than `105004` (v4 F-Droid `CurrentVersionCode`), or when it is above
  `2100000000` (Android's ceiling). Every release bump moves it up, so a later F-Droid build of
  NextGen is an upgrade over v4 for Android's version check. No override variable.
- **`play` flavor sets no `versionCode`.** EAS (`appVersionSource: remote`, `autoIncrement`) owns
  it, as today.
- **Google services file:** never set `android.googleServicesFile` when the flavor is `foss`, even
  if `GOOGLE_SERVICES_JSON` points at a file. That file makes Expo add the Google services Gradle
  plugin, which the free-software build must not carry.
- **Display name stays `Podverse Next`.** The launcher label changes with the store cutover for
  every platform, not in this set.
- **iOS is untouched** by the flavor (bundle id, entitlements, app group).

## Files

apps/mobile/androidFlavor.js
apps/mobile/androidFlavor.test.ts
apps/mobile/app.config.ts
apps/mobile/app.config.test.ts
apps/mobile/fossNativeModules.js
apps/mobile/fossNativeModules.test.ts
apps/mobile/vitest.config.ts
apps/mobile/.env.example
.cursor/rules/mobile-next-store-identity.mdc
release-notes/scratchpad.md

## Steps

### 1. `apps/mobile/androidFlavor.js` (new, CommonJS)

Same module style as `apps/mobile/fossNativeModules.js` (`require`, JSDoc types,
`module.exports`). It must stay plain JavaScript: the Expo config loader compiles
`app.config.ts` and then Node requires the output, so a sibling `.ts` import does not resolve
(same constraint as `src/config/deepLinkSchemes.js`).

Exports:

- `FOSS_ANDROID_APPLICATION_ID` = `'com.podverse.fdroid'`
- `V4_FDROID_LAST_VERSION_CODE` = `105004`
- `androidFlavorFromEnv(env)` → `'play' | 'foss'`. Reads `env.MOBILE_ANDROID_FLAVOR`, trims it,
  applies the value table above, throws on anything else.
- `isFossAndroidFlavor(env)` → `androidFlavorFromEnv(env) === 'foss'`
- `assertFossAndroidEnv(env)` → throws the consistency message above when push is not
  `unifiedpush` or billing is not `unavailable` (both trimmed). Returns nothing.
- `fossAndroidVersionCode(version)` → number, per the derivation and the four throws above. Error
  messages name the offending version string and the rule it broke.

One short header comment: what the module decides (Android build flavor, free-software identity,
version code) and that it is JavaScript because the Expo config loader requires it. No plan or
issue references in comments.

### 2. `apps/mobile/fossNativeModules.js`

- `require('./androidFlavor')` for `isFossAndroidFlavor`.
- `wantsFcmNativeModules(env)`: return `false` first when `isFossAndroidFlavor(env)`.
- `wantsStoreBillingNativeModule(env)`: return `false` first when `isFossAndroidFlavor(env)`.
- Update the two JSDoc lines so they say the free-software flavor never links these modules.
- No other behavior changes. `googleServicesPaths` stays as is (the config omits the Android file
  for `foss`; see step 3).

### 3. `apps/mobile/app.config.ts`

- Import `FOSS_ANDROID_APPLICATION_ID`, `assertFossAndroidEnv`, `fossAndroidVersionCode`, and
  `isFossAndroidFlavor` from `./androidFlavor` (value import, beside the existing
  `./fossNativeModules` import).
- Near `const googleServices = …`, add:
  - `const fossAndroid = isFossAndroidFlavor(process.env);`
  - `if (fossAndroid) { assertFossAndroidEnv(process.env); }`
- In `android`:
  - `package: fossAndroid ? FOSS_ANDROID_APPLICATION_ID : 'com.podverse.app.next',` (keep the
    Play literal in this file; the store-identity rule names this file as the identity source).
  - `...(fossAndroid ? { versionCode: fossAndroidVersionCode(packageJson.version) } : {}),`
  - Google services: `...(fossAndroid || googleServices.android === null ? {} : { googleServicesFile: googleServices.android }),`
- Do not touch `ios`, `name`, `slug`, `scheme`, `extra`, or the plugin list in this plan. The
  billing and Firebase plugin arrays already drop out for `foss`, because the assert guarantees
  `unifiedpush` and `unavailable`.
- Leave the `expo-build-properties` `android.usesCleartextTraffic` block alone; plan 11 owns it.

### 4. `apps/mobile/.env.example`

Directly under the `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER` line, add:

```text
# Android build flavor. Blank or "play" builds com.podverse.app.next. "foss" builds the
# free-software APK as com.podverse.fdroid and requires EXPO_PUBLIC_MOBILE_PUSH_PROVIDER="unifiedpush"
# and EXPO_PUBLIC_MOBILE_BILLING="unavailable". npm run mobile:fdroid:build sets all three.
MOBILE_ANDROID_FLAVOR=
```

(`mobile:fdroid:build` is added by plan 12 in the same set.)

### 5. `.cursor/rules/mobile-next-store-identity.mdc`

Keep every existing rule. Add a section at the end:

```markdown
## Free-software Android build

`MOBILE_ANDROID_FLAVOR=foss` is the one build that leaves `com.podverse.app.next`. It sets the
Android `package` to `com.podverse.fdroid`, the id F-Droid already publishes for the old app,
and derives `versionCode` from `apps/mobile/package.json` above that app's `105004`. Identity
logic lives in `apps/mobile/androidFlavor.js`; `app.config.ts` applies it.

- Do not add a `.next` or `.foss` variant of the F-Droid id.
- Do not change the Play or iOS identity to make the free-software build work.
- The local build signs with the debug keystore from the generated project. Never hand that APK
  to anyone else, and never upload it anywhere. Its signature cannot update an installed F-Droid
  copy, which is expected.
```

Also change the first bullet under "Until the operator explicitly says…" to:
`- Do not change iOS bundleIdentifier or the Play Android package away from com.podverse.app.next.`
(the free-software flavor is the documented exception below).

### 6. Tests

- `apps/mobile/androidFlavor.test.ts` (new). Use `createRequire` like
  `fossNativeModules.test.ts`. Cases:
  - flavor table: unset, `''`, `'  play '`, `'foss'` resolve; `'fdroid'` throws.
  - `fossAndroidVersionCode('5.6.0')` is `5006000`; `'5.10.12'` is `5010012`.
  - throws for `'5.6'`, `'5.6.0-beta.1'`, `'5.1000.0'`, `'0.105.4'` (result `105004`, not
    greater), and `'2101.0.0'`.
  - `assertFossAndroidEnv` passes for unifiedpush + unavailable; throws for `fcm`, for `none`, and
    for billing `store`.
- `apps/mobile/app.config.test.ts` (new). Each case: `vi.resetModules()`, `vi.stubEnv(...)` for the
  keys it needs (stub the others to `''`), then `await import('./app.config')` and read `.default`.
  `afterEach(() => vi.unstubAllEnvs())`. Spy `console.warn` like `fossNativeModules.test.ts`.
  Cases:
  - default env → Android `package` `com.podverse.app.next`, no `android.versionCode`, iOS
    `bundleIdentifier` `com.podverse.app.next`.
  - `MOBILE_ANDROID_FLAVOR=foss` + `unifiedpush` + `unavailable` → `package`
    `com.podverse.fdroid`, `versionCode` equals `fossAndroidVersionCode(packageJson.version)`,
    iOS bundle id unchanged, plugins contain neither `'expo-iap'` nor any
    `'@react-native-firebase/…'` entry.
  - same as above plus `GOOGLE_SERVICES_JSON` pointing at `apps/mobile/package.json` (an existing
    file) → no `android.googleServicesFile`.
  - `MOBILE_ANDROID_FLAVOR=foss` + push `fcm` → the import rejects with the consistency message.
- `apps/mobile/fossNativeModules.test.ts`: add one case — `MOBILE_ANDROID_FLAVOR: 'foss'` with push
  `fcm`, billing `store`, and both Google services files existing → Firebase packages and
  `expo-iap` all map to `{ platforms: { ios: null, android: null } }`. Add
  `MOBILE_ANDROID_FLAVOR?: string` to the `FossNativeModulesEnv` fixture type.
- `apps/mobile/vitest.config.ts`: add `'androidFlavor.test.ts'` and `'app.config.test.ts'` to
  `include` beside `'fossNativeModules.test.ts'`. In the header comment's module list, add one
  clause naming the Android build flavor and free-software identity (`androidFlavor.js`,
  `app.config.ts`).

If `app.config.test.ts` cannot import `app.config.ts` under vitest (for example a JSON or
`expo/config` resolution error), fix the import path or vitest config; do not drop the test.
If it truly cannot load, stop and report BLOCKED with the error.

## Tests

- `apps/mobile/androidFlavor.test.ts` (new, vitest)
- `apps/mobile/app.config.test.ts` (new, vitest)
- `apps/mobile/fossNativeModules.test.ts` (one added case)

No Maestro flow: nothing on screen changes, and the play build's identity is covered by
`app.config.test.ts`.

## Release scratchpad

```markdown
## Free-software Android build identity

- Surfaces: mobile (build config)
- Change: Setting `MOBILE_ANDROID_FLAVOR=foss` at prebuild builds the Android app as `com.podverse.fdroid`, the id F-Droid publishes for the old app, with a `versionCode` derived from the app version (5.6.0 → 5006000, above the old app's 105004). That build requires `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush` and `EXPO_PUBLIC_MOBILE_BILLING=unavailable`, never links Firebase or `expo-iap`, and never copies a Google services file. Unset keeps every Play and iOS build on `com.podverse.app.next` with EAS-managed version codes.
- Who notices: contributors building the free-software APK; nobody using a shipped build
- Operator steps: none
```

## Out of scope

- The recipe script, install helper, and README (plan 12).
- Cleartext handling (plan 11).
- The `expo-notifications` Firebase dependency (area B).
- Scans and the drift file (area D).
- Signing with a real free-software key, and any upload (deferred folders written by area C).
