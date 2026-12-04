**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 41 — Free-software dependency scan, drift file, and drift rule

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R24, R28, R33

## Runs after

20, 40

Plan 20 follows plans 12 and 13, so `apps/mobile/fdroid/build.sh` and
`apps/mobile/fdroid/README.md` already contain those edits when this plan runs. Plan 40 adds
`fdroid/fossSourceImports.test.ts` to the vitest `include` list.

## Goal

`npm run mobile:fdroid:build` fails when the release that it just assembled still contains
Firebase, Play Services, Play Billing, or an ad SDK. The same run records two libraries that
are not in that fail list, Play Install Referrer and the prebuilt Expo binaries, without
failing. `apps/mobile/fdroid/DRIFT.md` is the committed memory of what this binary gives up
and what is still unresolved. A cursor rule makes a later agent read that file when adding a
native dependency.

The scan does not rewrite `DRIFT.md`. A person moves a resolved blocker to History.

## What the code and the earlier plans give us

Checked on 1 December 2026, plus plans 12 and 20.

- Plan 12's checks phase, in order: APK exists, `aapt2` identity, release manifest
  (`networkSecurityConfig` present, `usesCleartextTraffic` not true), `apksigner`, then one
  comment marking where this scan runs. The output copy and `build-info.json` happen after the
  checks pass. A failing check does not copy the APK to `.artifacts/mobile-fdroid/`.
- Plan 20, before that comment: the release manifest fails when it contains `com.google.firebase`.
  Plan 20 also sets an `EXIT` trap to `restore_expo_notifications`. Do not replace that trap.
  During the checks phase, `expo-notifications/local-maven-repo` is already deleted. The trap
  restores it when the script exits.
- Plan 20's patch removes `com.google.firebase:firebase-messaging` from `expo-notifications` on
  this build only. A scan hit on `com.google.firebase` means that patch did not hold.
- `apps/mobile/node_modules/expo-application/android/build.gradle` has
  `implementation 'com.android.installreferrer:installreferrer:2.2'`. `expo-notifications`
  depends on `expo-application` (`apps/mobile/package-lock.json`, `expo-notifications` 58.1.5).
- `apps/mobile/node_modules/expo-dev-launcher/android/build.gradle` declares
  `com.google.android.gms:play-services-code-scanner` and `com.google.mlkit:barcode-scanning`
  as `debugOnly`. They are not part of a release graph. If either coordinate appears on
  `releaseRuntimeClasspath`, the scan fails.
- A clean install has 21 directories named `local-maven-repo` under `apps/mobile/node_modules`
  (counted 1 December 2026). One of them is `expo-notifications`. The recipe deletes that one
  before Gradle, so a count taken during the checks phase is 20. F-Droid's builder will
  eventually want every one of those modules compiled from source. This set does not do that.
- `apps/mobile/modules/podverse-media-engine/android/src/main/AndroidManifest.xml` sets
  meta-data `android:name="com.google.android.gms.car.application"` to
  `@xml/automotive_app_desc`. That string is the Android Auto descriptor. It is not a Maven
  coordinate and it is not a Dalvik type descriptor. Keep it.
- `apps/mobile/node_modules/expo-iap/android/build.gradle` uses
  `io.github.hyochan.openiap:openiap-google`. Plan 10 unlinks `expo-iap` on this flavor, so a
  correct graph does not contain it. If the coordinate appears, the scan fails.
- Policy pages were re-read on 2026-12-01: Inclusion Policy, Anti-Features, Build Metadata
  Reference, Reproducible Builds, App Developer FAQ, Submitting Quick Start, and fdroid/admin
  issue 699 (it encourages disclosure). AI flag proposals 3211 and 3403 are closed and added
  no flag.
- Plan 20 owns the `expo-notifications` row in
  `.cursor/skills/mobile-fdroid-flavors/SKILL.md` and the Firebase sentence in § F-Droid build
  gate. This plan rewrites the rest of that section and leaves that sentence in place.
- There is no GitHub Actions workflow for this recipe. Do not add one. Later lanes run this
  same script.

## Decisions (settled; transcribe, do not reopen)

- **Fail the recipe** when the release graph or the APK dex contains any of these groups
  (the group id equals the token, or starts with the token plus a dot):
  `com.google.firebase`, `com.google.android.gms`, `com.google.android.play`,
  `com.google.mlkit`, `com.google.ads`, `com.android.billingclient`,
  `io.github.hyochan.openiap`. Also fail when the group or the artifact contains
  `crashlytics`.
- **Do not fail** on `com.android.installreferrer`. Print it. `DRIFT.md` keeps it under Open
  blockers until the declaration is gone or an operator override accepts it. Absence of the
  coordinate is also success: do not require it to be present.
- **Do not fail** on `com.google.android.material`, `com.google.code.gson`, `com.google.truth`,
  or `com.google.devtools.ksp`. Those are not the proprietary libraries in the list above.
- **Do not fail** on the prebuilt-repo count. Record the integer. `DRIFT.md` explains it.
- **Configuration is `releaseRuntimeClasspath` only.** That is the graph inside the release
  APK. Debug-only libraries stay off it.
- **Dex matches are Dalvik type descriptors**, prefixes `L` + the package path + `/`
  (`Lcom/google/android/gms/`). The dotted string `com.google.android.gms.car.application`
  does not match a dex search.
- **The release manifest is scanned, and the Auto descriptor is the one exemption.** After
  removing the exact string `com.google.android.gms.car.application`, any remaining
  `com.google.android.gms` fails the build. Do not skip the manifest. Do not read
  `res/xml/automotive_app_desc.xml`; the manifest already points at it, and that file is the
  path the exemption covers. Plan 20 already fails the manifest on `com.google.firebase`;
  leave that check in place.
- **The script never edits `DRIFT.md`.**
- **No new root npm script.** The scan runs inside `build.sh`.

## Files

apps/mobile/fdroid/scanDependencies.js
apps/mobile/fdroid/scanDependencies.test.ts
apps/mobile/fdroid/build.sh
apps/mobile/fdroid/DRIFT.md
apps/mobile/fdroid/README.md
apps/mobile/vitest.config.ts
.cursor/rules/mobile-fdroid-drift.mdc
.cursor/rules/rule-index.mdc
.cursor/skills/mobile-fdroid-flavors/SKILL.md
release-notes/scratchpad.md

## Steps

### 1. `apps/mobile/fdroid/scanDependencies.js` (new, CommonJS)

Same module style as `apps/mobile/fossNativeModules.js`. No dependencies beyond `node:fs` and
`node:path`. Header comment: the module classifies a Gradle `releaseRuntimeClasspath` dump and
the release APK's `classes*.dex` entries. `build.sh` is the caller. A forbidden hit means the
APK must not be copied out as a free-software build.

Export:

- `parseGradleDependencyText(text)` → `{ graphHeaderFound: boolean, coordinates: string[] }`
- `classifyMavenCoordinate(coordinate)` → `'forbidden' | 'noted' | 'ok'`
- `scanDexBuffers(buffers)` → `{ forbidden: string[], noted: string[] }`
- `scanManifestXml(text)` → `{ forbidden: string[] }`
- `buildScanReport({ coordinates, dexBuffers, manifestXml, prebuiltCount })` → the report object below
- A CLI when the file is the process entry (`require.main === module`)

**Gradle text.** `graphHeaderFound` is true when the text contains `releaseRuntimeClasspath`.
Coordinates: from each line, one Maven triple `group:artifact:version`. When the line contains
`->`, the reported version is the token after `->` (the resolved version); otherwise the third
field. Ignore a third field that does not start with a digit. Ignore `project :…` lines.
Return each distinct `group:artifact:version` once, sorted.

**Classify.** Forbidden and noted groups are the decision lists above. A coordinate that
matches both is forbidden. Comparison is case-sensitive.

**Dex.** Concatenate nothing across buffers for the result: a prefix hit in any buffer counts
once. Forbidden prefixes, in this order when reporting:

- `Lcom/google/firebase/`
- `Lcom/google/android/gms/`
- `Lcom/google/android/play/`
- `Lcom/google/mlkit/`
- `Lcom/google/ads/`
- `Lcom/android/billingclient/`
- `Lio/github/hyochan/openiap/`
- `Lcom/crashlytics/`

Noted prefix: `Lcom/android/installreferrer/`. Search the raw bytes for the ASCII prefix.
Do not decode the dex file.

**Manifest.** `scanManifestXml` deletes every occurrence of the exact string
`com.google.android.gms.car.application`, then returns `['com.google.android.gms']` when that
remainder still contains `com.google.android.gms`. Otherwise `forbidden` is empty. This is the
whole exemption. A second copy of `com.google.android.gms` that is not that descriptor still
fails.

**Report object**, key order:

```json
{
  "configuration": "releaseRuntimeClasspath",
  "forbidden": [],
  "noted": [],
  "dexForbidden": [],
  "dexNoted": [],
  "manifestForbidden": [],
  "prebuiltExpoMavenRepos": 0
}
```

`forbidden` and `noted` are the classified coordinates. `dexForbidden` and `dexNoted` are the
prefixes that matched. `manifestForbidden` is the result of `scanManifestXml`.
`prebuiltExpoMavenRepos` is the integer argument, unchanged.

**CLI.** Arguments: `--gradle-text <path>`, `--dex-dir <path>`, `--manifest-xml <path>`,
`--prebuilt-count <n>`, `--json <path>`. Read every file in the dex dir whose name matches
`classes` followed by optional digits and `.dex`. Write the report JSON to `--json` (two-space
indent, trailing newline) even when the process will exit 1.

Stdout on success, stderr on failure, these lines:

```text
dependency scan: releaseRuntimeClasspath
forbidden: (none)
noted: <comma-separated, or (none)>
dex forbidden: (none)
dex noted: <comma-separated, or (none)>
manifest forbidden: (none)
prebuilt Expo local-maven-repo directories: <n>
```

Exit 1 when `graphHeaderFound` is false, when the dex dir has no `classes*.dex` file, when
`forbidden` is non-empty, when `dexForbidden` is non-empty, or when `manifestForbidden` is
non-empty. Otherwise exit 0. Noted hits do not change the exit code.

### 2. `apps/mobile/fdroid/scanDependencies.test.ts` (new, vitest)

`createRequire`, same binding style as `apps/mobile/fossNativeModules.test.ts`.

`describe('free-software dependency scan', …)`:

- A dump that contains the header `releaseRuntimeClasspath` plus
  `+--- com.google.android.material:material:1.13.0`,
  `+--- com.android.installreferrer:installreferrer:2.2`, and
  `+--- project :expo-modules-core` classifies material as `ok`, installreferrer as `noted`,
  and drops the project line. `buildScanReport` then has `forbidden: []` and noted equal to
  the installreferrer coordinate. Exit-code logic: that report is success (assert
  `forbidden`, `dexForbidden`, and `manifestForbidden` empty).
- The same dump plus `+--- com.google.firebase:firebase-messaging:25.0.1 (*)` puts
  `com.google.firebase:firebase-messaging:25.0.1` in `forbidden`.
- A line `+--- com.android.installreferrer:installreferrer:2.1 -> 2.2` reports version `2.2`.
- Text that does not contain `releaseRuntimeClasspath` returns `graphHeaderFound: false`.
- `classifyMavenCoordinate('com.google.mlkit:barcode-scanning:17.3.0')` is `forbidden`.
- `classifyMavenCoordinate('io.github.hyochan.openiap:openiap-google:1.0.0')` is `forbidden`.
- `classifyMavenCoordinate('com.google.truth:truth:1.4.5')` is `ok`.
- `scanDexBuffers` of a buffer whose bytes are `com.google.android.gms.car.application`
  returns empty `forbidden` and empty `noted`.
- `scanDexBuffers` of a buffer that contains `Lcom/google/android/gms/common/api/GoogleApi;`
  returns `forbidden: ['Lcom/google/android/gms/']`.
- `scanDexBuffers` of a buffer that contains
  `Lcom/android/installreferrer/api/InstallReferrerClient;` returns that prefix in `noted`
  and nothing in `forbidden`.
- `scanManifestXml` of a dump that contains only `android:name="com.google.android.gms.car.application"`
  returns `forbidden: []`. The same dump plus `com.google.android.gms.ads` returns
  `forbidden: ['com.google.android.gms']`.
- `buildScanReport` with `prebuiltCount: 20` sets `prebuiltExpoMavenRepos` to 20. Success for
  the exit decision is `forbidden`, `dexForbidden`, and `manifestForbidden` all empty.

Build coordinate and descriptor fixtures by concatenation when the contiguous text would also
be a source-import specifier. Gradle coordinates and `L…` descriptors are not import
statements; plain strings in this test are fine. Do not write a `from 'expo-iap'` line here.

### 3. `apps/mobile/fdroid/build.sh`

In the checks phase, delete the comment that marks where the dependency scan runs (it sits
after the signature check). Plan 20's Firebase manifest check stays where it is, before that
spot.

In its place, still inside the checks phase, after `apksigner` has succeeded:

- `mkdir -p "$OUT_DIR"`
- `PREBUILT_COUNT=$(find "$MOBILE_DIR/node_modules" -type d -name local-maven-repo | wc -l | tr -d ' ')`
- `GRADLE_DEPS=$(mktemp)`, `DEX_DIR=$(mktemp -d)`, and `MANIFEST_FILE=$(mktemp)`. Do not
  register an `EXIT` trap. The existing trap restores `expo-notifications`. Remove all three
  temp paths with `rm -rf` on the failure path and on the success path before the checks phase
  ends.
- Plan 20 captures `aapt2 dump xmltree` in `MANIFEST_XML` for the cleartext and Firebase
  checks. Write that variable to `$MANIFEST_FILE`. If the dump is not in a variable yet, assign
  `MANIFEST_XML` once, ahead of those checks, and reuse it. Do not dump the manifest a second
  time.
- From `"$MOBILE_DIR/android"`, run
  `./gradlew :app:dependencies --configuration releaseRuntimeClasspath --no-daemon --console=plain`
  and redirect stdout to `$GRADLE_DEPS`. On a non-zero exit, print the last 40 lines of that
  file and exit 1.
- `unzip -q -o "$APK" 'classes*.dex' -d "$DEX_DIR"`. When `unzip` is missing, or it exits
  non-zero, exit 1 with the reason.
- `node "$SCRIPT_DIR/scanDependencies.js" --gradle-text "$GRADLE_DEPS" --dex-dir "$DEX_DIR" --manifest-xml "$MANIFEST_FILE" --prebuilt-count "$PREBUILT_COUNT" --json "$OUT_DIR/dependency-scan.json"`.
  The script prints the report. A non-zero exit fails the build. Leave the JSON in place on
  failure so the coordinates are on disk; do not copy the APK (plan 12 only copies after the
  checks phase returns).

In the `build-info.json` object (plan 12's `node -e`, with plan 20's `expoNotificationsPatch`
already added after `signing`), add `dependencyScan` immediately after `expoNotificationsPatch`.
Its value is the parsed `dependency-scan.json`, the object, not a string. If that file is
missing, throw.

### 4. `apps/mobile/vitest.config.ts`

- In `include`, directly after `'fdroid/fossSourceImports.test.ts'` (plan 40), add
  `'fdroid/scanDependencies.test.ts'`.
- In the header comment, add one clause after plan 40's source-import clause: the
  free-software dependency-scan classifier (`fdroid/scanDependencies.test.ts`).

### 5. `apps/mobile/fdroid/DRIFT.md` (new)

Commit this file. Do not empty it later. It is not `release-notes/scratchpad.md`. Write it
as below. No plan numbers, no `.llm/` links.

```markdown
# Free-software Android drift

Last policy re-read: 2026-12-01
Pages re-read: Inclusion Policy, Anti-Features, Build Metadata Reference, Reproducible Builds, App Developer FAQ, Submitting Quick Start, fdroid/admin 699 (encourages disclosure). AI flag proposals 3211 and 3403 are closed and added no flag.

## Accepted differences

- Remote push is UnifiedPush. FCM is not in this binary. With no UnifiedPush distributor installed, remote push does not arrive. The rest of the app works.
- Membership purchase opens the website. Play Billing is not in this binary. There is no Play purchase sheet.
- Play in-app updates are absent. This binary does not download an APK.
- Local notifications stay: scheduling, channels, the permission request, and tap routing. `npm run mobile:fdroid:build` patches `expo-notifications` so this APK does not link `com.google.firebase:firebase-messaging`, then restores the installed package when the script exits. Device push tokens and topic subscriptions reject in this binary. Play, iOS, dev, and E2E builds keep FCM.
- The Android Auto media descriptor stays. The manifest name `com.google.android.gms.car.application` points at `automotive_app_desc.xml` in `podverse-media-engine`. That string is not the Play Services library. Phone playback does not need a Play Services host.

## Open blockers

### Play Install Referrer

`expo-application` declares `com.android.installreferrer:installreferrer:2.2` on its Android `implementation` line. `expo-notifications` depends on `expo-application`, and this binary still links `expo-notifications`. The dependency scan prints the coordinate when `releaseRuntimeClasspath` contains it. The scan does not fail the local recipe for it. This is not an accepted difference. Remove the declaration, or record an operator override, before anyone outside this project receives the APK.

### Prebuilt Expo Android binaries

A clean `npm run mobile:install` tree has 21 `local-maven-repo` directories under `apps/mobile/node_modules`. The recipe deletes the one inside `expo-notifications` so that module compiles from the patched sources, and the scan's recorded count during the build is one lower. The other modules still resolve prebuilt binaries. A later F-Droid listing needs those modules built from source. The count does not fail the local recipe.

### If the expo-notifications patch cannot be kept

This is not a scan failure while the patch builds. The recipe's approach is the patch above. If that patch cannot compile, or local notification support cannot be kept, the next approach is a separate change: unlink `expo-notifications` on this flavor and load it lazily, with a small Android notification path of our own. If that also fails, add the user-visible loss in this section and do not hand out a binary that links Firebase under `com.podverse.fdroid`.

## Patch notes for a release branch

- (none, while the same commit builds)

## History

- 2026-12-01 — Policy pages re-read. Opened this file with the accepted differences and the open blockers above.
```

### 6. `.cursor/rules/mobile-fdroid-drift.mdc` (new)

Front matter, `alwaysApply: false`:

```yaml
description: Read the free-software Android drift file when changing native, Expo, or Maven dependencies
globs:
  - "apps/mobile/**"
```

Body, title `# Free-software Android drift`:

- A change that adds or upgrades a native module, an Expo module, or a Maven dependency under
  `apps/mobile` reads `apps/mobile/fdroid/DRIFT.md` in the same change.
- When that change would make `npm run mobile:fdroid:build` fail its dependency scan, the same
  change fixes the dependency or adds a block under Open blockers. Do not leave a newly failing
  scan with the file untouched.
- Do not empty `apps/mobile/fdroid/DRIFT.md`. When a blocker is resolved, move that block to
  History with the date. The dependency scan does not edit the file.
- A value import or `require` of `@react-native-firebase/*` or `expo-iap` belongs only in the
  gate files the source check allows: `apps/mobile/src/push/firebaseNativeModules.ts` (the two
  `require` calls), `apps/mobile/src/billing/playBillingClient.ts`, and
  `apps/mobile/src/billing/storekitBillingClient.ts` (the `expo-iap` value import).
  `playBillingClient` and `storekitBillingClient` load through `import()` in
  `apps/mobile/src/billing/createBillingClient.ts`. `apps/mobile/fdroid/fossSourceImports.test.ts`
  fails the mobile unit tests otherwise.
- The Android Auto descriptor string `com.google.android.gms.car.application` is not a Play
  Services dependency. Do not remove it to satisfy a text search. The dex scan matches Dalvik
  type descriptors in `classes*.dex`. The manifest scan allows that one string and fails on any
  other `com.google.android.gms` text in the release manifest.
- Before a stable F-Droid submission, a person re-reads the policy pages named at the top of
  `DRIFT.md` and updates that date. The deploy checklist owns that step. The local recipe does
  not.

### 7. `.cursor/rules/rule-index.mdc`

Add one bullet after the store-build bullet (the one that names `mobile-store-builds-on-demand`
and `mobile-next-store-identity`):

- A native module, an Expo module, or a Maven dependency under `apps/mobile`, or the
  free-software Android build → `mobile-fdroid-drift`

Leave the other bullets as they are.

### 8. `.cursor/skills/mobile-fdroid-flavors/SKILL.md`

Rewrite § F-Droid build gate. Keep plan 20's register row and plan 20's LLM-guidance bullet
about `getDevicePushTokenAsync`. Do not edit the register table.

Replace the section's prose and numbered list with:

`npm run mobile:fdroid:build` is the free-software build. It sets `MOBILE_ANDROID_FLAVOR=foss`,
`EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush`, and `EXPO_PUBLIC_MOBILE_BILLING=unavailable`.
A prebuild that sets the flavor outside that command is not this gate.

Before calling an Android binary F-Droid compliant:

1. Build with `npm run mobile:fdroid:build`. The checks below read that prebuild and that
   release APK.
2. The generated project does not autolink `@react-native-firebase/*` or `expo-iap`.
   `fossNativeModules.js` drops both when `MOBILE_ANDROID_FLAVOR=foss`.
3. `expo-notifications` passes only through the recipe's patch. A prebuild with
   `MOBILE_ANDROID_FLAVOR=foss` outside `npm run mobile:fdroid:build` still links Firebase
   through it.
4. The recipe's dependency scan fails the build when `releaseRuntimeClasspath` or the APK dex
   contains a forbidden library: `com.google.firebase`, `com.google.android.gms`,
   `com.google.android.play`, `com.google.mlkit`, `com.google.ads`, `com.android.billingclient`,
   `io.github.hyochan.openiap`, or Crashlytics. Dex matches are Dalvik type descriptors
   (`Lcom/google/android/gms/`). In the release manifest, the only allowed
   `com.google.android.gms` string is `com.google.android.gms.car.application`. The scan prints
   `com.android.installreferrer` and does not fail on it. Results land in
   `.artifacts/mobile-fdroid/dependency-scan.json` and in `build-info.json` under
   `dependencyScan`. Open blockers live in `apps/mobile/fdroid/DRIFT.md`.
5. `npm --prefix apps/mobile run test` includes `fdroid/fossSourceImports.test.ts`, which
   fails when a value import or `require` of those npm packages, or a static import of the
   Play and StoreKit billing clients, appears outside the gate files.
6. Keep Firebase calls behind the FCM push provider so UnifiedPush JavaScript never needs the
   native module.

Under § LLM guidance, add one bullet: before adding or upgrading a native module, an Expo
module, or a Maven dependency under `apps/mobile`, read `apps/mobile/fdroid/DRIFT.md` and
`.cursor/rules/mobile-fdroid-drift.mdc`.

Then run, from the repo root, only:

`./node_modules/.bin/prettier --write .cursor/skills/mobile-fdroid-flavors/SKILL.md`

That keeps the register table aligned. Do not rewrap `DRIFT.md` or the new rule by hand beyond
what is specified above.

### 9. `apps/mobile/fdroid/README.md`

Add a section **Dependency Scan** after **Notifications Without Firebase** and before
**Reuse by Later Lanes**:

- The checks phase runs `scanDependencies.js` on Gradle's `releaseRuntimeClasspath`, on
  `classes*.dex` inside the APK, and on the release manifest.
- The build stops when that graph contains Firebase, Play Services, Play Billing, Play Core,
  ML Kit, Crashlytics, or an ad SDK. In the manifest, `com.google.android.gms.car.application`
  is the Android Auto descriptor and is the one allowed `com.google.android.gms` string.
- The build prints Play Install Referrer when it is present and still finishes. It records how
  many `local-maven-repo` directories it saw. Both are described in [DRIFT.md](DRIFT.md).
- `build-info.json` includes `dependencyScan`. The full JSON is also
  `.artifacts/mobile-fdroid/dependency-scan.json`.
- A dependency added later that would fail this scan has to be removed in that same change, or
  named under Open blockers in `DRIFT.md`.

In **Build**, where the checks are listed, add one clause: the dependency scan described below.

### 10. Release scratchpad

Append the entry in § Release scratchpad. Do not edit any other entry in the file.

## Tests

- `apps/mobile/fdroid/scanDependencies.test.ts` (new, vitest): coordinate classification,
  the release-graph header, resolved versions, dex descriptors versus the Android Auto string,
  and the prebuilt-repo count passing through the report.

No Maestro flow. The proof that the assembled APK's graph is clean is the operator's
`npm run mobile:fdroid:build`, which Close already lists. A successful run writes
`dependencyScan.forbidden` as an empty array.

## Release scratchpad

```markdown
## Free-software Android dependency scan

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` fails when the release classpath or the APK dex contains Firebase, Play Services, Play Billing, Play Core, ML Kit, Crashlytics, or an ad SDK. The Android Auto media descriptor is not treated as a Play Services library. The scan records Play Install Referrer (from `expo-application`, via `expo-notifications`) and the number of prebuilt Expo `local-maven-repo` directories without failing. `apps/mobile/fdroid/DRIFT.md` is the memory for those two items and for what this binary gives up. `build-info.json` gains `dependencyScan`.
- Who notices: contributors building the free-software APK
- Operator steps: while Play Install Referrer or the prebuilt Expo binaries are listed under Open blockers in `apps/mobile/fdroid/DRIFT.md`, keep the APK on our own devices
```

## Out of scope

- Removing `com.android.installreferrer` or rebuilding every Expo module from source.
- A GitHub Actions workflow, a signing key, and any store submission.
- Editing the `alt-distribution` briefs (plan 31).
- The source-import checker itself (plan 40). This plan only names it from the rule and the skill.
