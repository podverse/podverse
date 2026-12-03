**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 12 — Free-software build recipe and local install

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R6, R9, R15, R22, R23, R27, R36

## Runs after

10, 11

## Goal

One root command builds a locally installable free-software APK (`com.podverse.fdroid`) from
this monorepo, with no EAS, no secrets, and no signing key. A second command installs it on a
device. The recipe records APK size and wall time, and it fails when the APK's identity or
release manifest is wrong. Later lanes (GitHub Release attachment, IzzyOnDroid, an F-Droid
recipe) reuse the same script and output instead of writing their own.

## What the code gives us

- Plan 10: `MOBILE_ANDROID_FLAVOR=foss` → package `com.podverse.fdroid`, derived `versionCode`
  (`fossAndroidVersionCode` in `apps/mobile/androidFlavor.js`), Firebase and `expo-iap`
  unlinked, no Google services file. It throws unless push is `unifiedpush` and billing is
  `unavailable`.
- Plan 11: every Android build ships `@xml/network_security_config` and no blanket cleartext flag.
- The Expo prebuild template signs `release` with `signingConfigs.debug` (the generated
  `android/app/debug.keystore`). That is how the local APK installs without any free-software
  key.
- `scripts/mobile/eas-build-pre-install.sh` already does the root `npm ci --ignore-scripts` and
  compiles exactly the `@podverse/*` packages mobile reaches (`MOBILE_PACKAGES`, checked by
  `check-eas-mobile-packages.mjs`). The recipe calls it, so the compile list stays in one place.
- `scripts/mobile/run-expo-macos.sh` holds the Nix-variable strip and the Android SDK / JDK
  detection. This plan moves both into a sourced helper so the recipe and that script share them.
- Expo honors `EXPO_NO_DOTENV=1` in `@expo/env`, and `apps/mobile/react-native.config.js` loads env
  through `loadProjectEnv`, which honors it too. So the recipe's exported env is the only env, at
  prebuild, at Gradle autolinking, and in the Metro release bundle.

## Decisions (settled; transcribe, do not reopen)

- **Signing:** debug keystore from the generated project. The recipe never reads, creates, or
  asks for a keystore. Anyone can produce that signature, so the README says the APK is for our
  own devices only.
- **A phone that has the v4 F-Droid app:** Android refuses the install
  (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) because the signatures differ. The install helper
  explains that and stops. It never uninstalls anything. Testing happens on a device or emulator
  without the v4 F-Droid app. The in-place update over v4 is a separate deferred test.
- **Public build values come from a file outside the repo,** default
  `~/.config/podverse/mobile-fdroid.env`, template `apps/mobile/fdroid/build.env.example`. It is
  not under `dev/env-overrides/local/`: `scripts/local-env/setup.sh` sources every `*.env` there
  into one shell, and these `EXPO_PUBLIC_*` values (a deployed HTTPS API) would then leak into
  the dev `apps/mobile/.env`. The repo commits no real hostnames (`infra/k8s` uses
  `example.com`), so the template has empty values.
- **The recipe owns the flavor values.** It clears every `EXPO_PUBLIC_*` and Google services
  variable inherited from the shell, sources the file, then forces `MOBILE_ANDROID_FLAVOR=foss`,
  `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush`, `EXPO_PUBLIC_MOBILE_BILLING=unavailable`, and
  unsets the dev and test switches listed in step 3.
- **API must be HTTPS** (`https://<host>/api/v<N>…`). A release-like build against a plain-HTTP API
  is not a use case; the dev client covers local APIs.
- **ABI default `arm64-v8a`.** Phones and the Apple Silicon emulator are arm64, the build is
  faster, and the IzzyOnDroid size question is about the arm64 APK. `--abi all` builds the
  universal APK.
- **Output:** `.artifacts/mobile-fdroid/` (gitignored), APK name
  `podverse-fdroid-<versionName>-<versionCode>-<abiLabel>.apk`, plus `build-info.json` for the
  latest run. A later signing step re-signs this APK with `apksigner`; the recipe does not
  produce a separate unsigned file.
- **Timing:** the recipe records wall time per phase on whatever host runs it. Timing on a
  Debian-like builder comes from the first run of the later GitHub Actions lane, which runs this
  same script on Linux. This set does not add a container.
- **The scan for forbidden libraries is area D's.** This recipe checks identity, the release
  manifest, and the signature only. It leaves a marked place for D's scan (step 2, check block).
- **`apps/mobile/android` is replaced** by the free-software project. The recipe says so at the end
  and prints the command that restores the dev project.

## Files

scripts/mobile/native-toolchain-env.sh
scripts/mobile/run-expo-macos.sh
scripts/mobile/eas-build-pre-install.sh
apps/mobile/fdroid/build.sh
apps/mobile/fdroid/install.sh
apps/mobile/fdroid/build.env.example
apps/mobile/fdroid/README.md
package.json
apps/mobile/APPS-MOBILE.md
release-notes/scratchpad.md

## Steps

### 1. `scripts/mobile/native-toolchain-env.sh` (new, sourced, not executed)

Header: sourced by `run-expo-macos.sh` and `apps/mobile/fdroid/build.sh` /
`install.sh`; defines functions only; changes nothing when sourced. No `set -e` inside, no
`exit` (functions `return 1` after printing the error to stderr).

- `strip_nix_toolchain_env` — exactly the current block from `run-expo-macos.sh` lines 32–40:
  `unset DEVELOPER_DIR SDKROOT`, the `CC CXX …` list, the `CFLAGS …` list, and the loop that
  unsets `NIX_*`, `__NIX_*`, `DETERMINISTIC_BUILD`. Move the explanatory comment block about why
  (the Nix clang wrapper and xcodebuild) with it.
- `export_android_toolchain_env` — exactly the current Android branch of `run-expo-macos.sh`
  (lines 85–117): `ANDROID_HOME` detection (`$HOME/Library/Android/sdk`, then `$HOME/Android/Sdk`),
  `ANDROID_SDK_ROOT`, `JAVA_HOME` from an existing value or Android Studio's bundled JBR, the same
  error messages, and the `PATH` prefix
  (`$JAVA_HOME/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin`).
  Each `exit 1` becomes `return 1`.

### 2. `scripts/mobile/run-expo-macos.sh`

- After the `PLATFORM` check and `REPO_ROOT`, `source "$SCRIPT_DIR/native-toolchain-env.sh"`.
- Replace the strip block with `strip_nix_toolchain_env`.
- In the Android `else` branch, replace the SDK/JDK block with
  `export_android_toolchain_env || exit 1`, keep the `apps/mobile/android` existence check after
  it.
- Behavior, messages, and order (strip → node/npm check → PATH trim → platform toolchain) stay
  identical. Trim the header comment so it no longer duplicates the moved explanation; point at
  the helper instead.

### 3. `apps/mobile/fdroid/build.sh` (new, executable, `#!/usr/bin/env bash`, `set -euo pipefail`)

Header comment: what it builds (free-software APK, `com.podverse.fdroid`, UnifiedPush, no store
billing), that it signs with the generated debug keystore, that it uses no EAS and no secrets,
that it replaces `apps/mobile/android`, and the usage lines:

```text
npm run mobile:fdroid:build
npm run mobile:fdroid:build -- --env-file <path> --abi all
npm run mobile:fdroid:build -- --no-install
```

Paths: `SCRIPT_DIR`, `MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"`,
`REPO_ROOT="$(cd "$MOBILE_DIR/../.." && pwd)"`, `OUT_DIR="$REPO_ROOT/.artifacts/mobile-fdroid"`.

**Flags** (unknown flag → error and exit 1):

- `--env-file <path>`, default `${HOME}/.config/podverse/mobile-fdroid.env`
- `--abi <arm64-v8a|armeabi-v7a|x86_64|x86|all>`, default `arm64-v8a`. `all` maps to
  `armeabi-v7a,arm64-v8a,x86,x86_64` with label `universal`; a single ABI is its own label.
- `--no-install` skips the dependency installs (for iteration on a tree that is already installed).

**Phase timing:** record `date +%s` at start and at each phase boundary. Phases: `install`,
`prebuild`, `gradle`, `checks`. Keep the numbers for `build-info.json`.

**Toolchain:** `source "$REPO_ROOT/scripts/mobile/native-toolchain-env.sh"`; on Darwin call
`strip_nix_toolchain_env`; then `export_android_toolchain_env || exit 1`. Require `node` and `npm`
on `PATH` (same messages as `run-expo-macos.sh`).

**Env (before any install, so a bad file fails in seconds):**

- When the env file is missing: print that it is missing, that the template is
  `apps/mobile/fdroid/build.env.example`, and the copy command
  `cp apps/mobile/fdroid/build.env.example ~/.config/podverse/mobile-fdroid.env`; exit 1.
- Unset every exported variable whose name starts with `EXPO_PUBLIC_`
  (`while read -r name; do unset "$name"; done < <(compgen -e | grep '^EXPO_PUBLIC_' || true)`),
  plus `GOOGLE_SERVICES_INFO_PLIST`, `GOOGLE_SERVICES_JSON`, and `MOBILE_ANDROID_FLAVOR`.
- `set -a; . "$ENV_FILE"; set +a`
- Force: `export MOBILE_ANDROID_FLAVOR=foss EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush EXPO_PUBLIC_MOBILE_BILLING=unavailable EXPO_NO_DOTENV=1`
- Unset again after sourcing: `GOOGLE_SERVICES_INFO_PLIST GOOGLE_SERVICES_JSON EXPO_PUBLIC_MOBILE_E2E EXPO_PUBLIC_MOBILE_ADD_BY_RSS_ALLOW_INSECURE_CREDENTIALS EXPO_PUBLIC_MOBILE_PERF EXPO_PUBLIC_MOBILE_PERF_NO_IMAGES`
- API check: `API_URL="${EXPO_PUBLIC_MOBILE_API_BASE_URL:-${EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID:-}}"`.
  Exit 1 unless it matches `^https://[^/]+/api/v[0-9]+` (bash `[[ =~ ]]`), with a message naming
  both variables.
- Expected values from Node, so the shell never re-implements plan 10's math:
  `VERSION_NAME` = `node -p "require('$MOBILE_DIR/package.json').version"`;
  `VERSION_CODE` = `node -p "require('$MOBILE_DIR/androidFlavor.js').fossAndroidVersionCode(require('$MOBILE_DIR/package.json').version)"`;
  `APPLICATION_ID` = `node -p "require('$MOBILE_DIR/androidFlavor.js').FOSS_ANDROID_APPLICATION_ID"`.

**Install phase** (skipped with `--no-install`):

- `bash "$REPO_ROOT/scripts/mobile/eas-build-pre-install.sh"` (root install + `MOBILE_PACKAGES`).
- `npm ci --prefix "$MOBILE_DIR"`
- Always, even with `--no-install`: `npm --prefix "$MOBILE_DIR" run i18n-compile` (compiled
  catalogs are gitignored).

**Prebuild phase:**
`CI=1 npm --prefix "$MOBILE_DIR" run prebuild -- --platform android --clean --no-install`
(`npm run` sets the working directory to `apps/mobile`, which Expo uses as the project root;
`CI=1` skips the dirty-tree prompt, as `prebuild-macos.sh` does).

**Gradle phase:**
`(cd "$MOBILE_DIR/android" && ./gradlew assembleRelease --no-daemon "-PreactNativeArchitectures=$ABIS")`.
The exported env reaches Gradle, autolinking, and the Metro bundle task.

**Checks phase** (each failure prints what was expected and what was found, then exit 1):

- `APK="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"` must exist.
- Build tools: newest directory under `$ANDROID_HOME/build-tools`
  (`ls -1 "$ANDROID_HOME/build-tools" | sort -V | tail -n 1`); `AAPT2` and `APKSIGNER` inside it
  must be executable.
- Identity: `"$AAPT2" dump badging "$APK"` first line must contain
  `package: name='$APPLICATION_ID'` and `versionCode='$VERSION_CODE'` and
  `versionName='$VERSION_NAME'`.
- Release manifest: `"$AAPT2" dump xmltree --file AndroidManifest.xml "$APK"`. Fail when the
  output has no line containing `android:networkSecurityConfig`. Fail when a line contains
  `android:usesCleartextTraffic` and `0xffffffff` (true).
- Signature: `"$APKSIGNER" verify --print-certs "$APK"` must exit 0; keep its
  `Signer #1 certificate SHA-256 digest:` value for `build-info.json` and print it.
- Leave one comment line marking where the free-software dependency scan runs; area D fills it.
  The comment states what goes there, not who adds it.

**Output:**

- `mkdir -p "$OUT_DIR"`; copy to
  `"$OUT_DIR/podverse-fdroid-${VERSION_NAME}-${VERSION_CODE}-${ABI_LABEL}.apk"`.
- SHA-256 with `sha256sum` when present, else `shasum -a 256`. Size with `wc -c <`.
- Write `"$OUT_DIR/build-info.json"` with `node -e` (never hand-built JSON), keys:
  `applicationId`, `versionName`, `versionCode`, `abis` (array), `abiLabel`, `apkFile` (file name),
  `apkBytes`, `apkSha256`, `signerSha256`, `signing` (`"debug-keystore"`), `gitCommit`
  (`git -C "$REPO_ROOT" rev-parse HEAD`), `gitDirty` (true when `git status --porcelain` is
  non-empty), `host` (`uname -sm`), `nodeVersion`, `javaVersion` (first line of `java -version`
  stderr), `installSkipped`, `phaseSeconds` (`install`, `prebuild`, `gradle`, `checks`),
  `totalSeconds`, `builtAt` (ISO time).
- Print a summary: APK path, size in MB (one decimal), total minutes and seconds, each phase.
- Print last, on its own lines: `apps/mobile/android now holds the free-software project.` and
  `Before the next dev Android run: npm run mobile:prebuild -- --clean`.

### 4. `apps/mobile/fdroid/install.sh` (new, executable)

Usage lines in the header:

```text
npm run mobile:fdroid:install
npm run mobile:fdroid:install -- --serial emulator-5556
npm run mobile:fdroid:install -- --apk <path>
```

- `source` the toolchain helper; `export_android_toolchain_env || exit 1`; `ADB="$ANDROID_HOME/platform-tools/adb"`.
- `--apk` default: `apkFile` from `.artifacts/mobile-fdroid/build-info.json` (read with
  `node -p`), joined to that directory. Missing file → message that says to run
  `npm run mobile:fdroid:build` first; exit 1.
- Device: `--serial`, else `ANDROID_SERIAL`, else the single `device` row of `adb devices`. Zero
  devices → error. More than one → error that lists the serials and shows `--serial`.
- `"$ADB" -s "$SERIAL" install -r "$APK"`, output captured and printed.
  - Output contains `INSTALL_FAILED_UPDATE_INCOMPATIBLE` → print: a `com.podverse.fdroid` signed
    with a different key is already installed, most often the F-Droid build of the old app; this
    APK carries a local debug signature and cannot replace it; this script never uninstalls it,
    and uninstalling it deletes that app's data; use a device or emulator without it. Exit 1.
  - Output contains `INSTALL_FAILED_VERSION_DOWNGRADE` → print that the installed copy has a
    higher version code than this APK. Exit 1.
  - Any other failure → exit 1 after printing the output.
- On success: `"$ADB" -s "$SERIAL" shell monkey -p com.podverse.fdroid -c android.intent.category.LAUNCHER 1 >/dev/null`,
  then print that it was installed and launched on that serial.

### 5. `apps/mobile/fdroid/build.env.example` (new)

Comment header: copy to `~/.config/podverse/mobile-fdroid.env`; values are public build config
(the same `EXPO_PUBLIC_*` values the EAS `preview` environment holds for the Play beta build);
no secrets; the recipe sets the push provider, billing, and flavor itself and ignores those keys
here. Keys, all empty, each with a one-line comment copied in spirit from
`apps/mobile/.env.example`:

```text
EXPO_PUBLIC_MOBILE_API_BASE_URL=
EXPO_PUBLIC_MOBILE_WEB_BASE_URL=
EXPO_PUBLIC_CONTACT_EMAIL=
EXPO_PUBLIC_ACCOUNT_SIGNUP_MODE=
EXPO_PUBLIC_MOBILE_DEEP_LINK_SCHEMES=
EXPO_PUBLIC_MOBILE_V4V_ENABLED=
EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID=
```

The API line's comment says it must be `https://` and include `/api/v2`.

### 6. `apps/mobile/fdroid/README.md` (new)

Contributor doc (not a plan). Sections, in this order, title-case headings:

1. **What This Builds** — free-software Android APK, id `com.podverse.fdroid` (the F-Droid id of
   the old app), versionCode rule, UnifiedPush instead of FCM, membership purchase on the website,
   no Play Billing. Not shipped anywhere. Play and iOS stay `com.podverse.app.next`.
2. **Prerequisites** — Android SDK with platform-tools and build-tools, JDK 17+ (Android Studio's
   bundled JBR is found automatically), Node from the repo dev shell. No EAS login, no keystore.
3. **Build Values** — the `build.env.example` copy step and where the values come from.
4. **Build** — `npm run mobile:fdroid:build` (**Mobile** tab), the flags, what the checks prove,
   the output paths, and the `build-info.json` fields that matter (`apkBytes`, `totalSeconds`,
   `phaseSeconds`).
5. **Install on a Device** — `npm run mobile:fdroid:install`, `--serial`, and the signature
   behavior: it installs where no `com.podverse.fdroid` exists; it is refused over the old F-Droid
   app, by design; do not uninstall the old app on a phone whose data you want to keep.
6. **Back to Dev Builds** — `npm run mobile:prebuild -- --clean` before the next
   `npm run mobile:android`.
7. **Signing** — debug keystore from the generated project; anyone can produce that signature, so
   the APK stays on our own devices. A release key, and replacing the old F-Droid app in place, are
   later steps described in
   [14-fdroid.md](/docs/proposals/v4-to-v5-migration/14-fdroid.md).
8. **Reuse by Later Lanes** — GitHub Release attachment, IzzyOnDroid, and an F-Droid build recipe
   run this script and read `build-info.json`; none of them is set up yet. A Linux runner works
   because the script uses only `ANDROID_HOME`, `JAVA_HOME`, Node, and npm.

Do not link anything under `.llm/`. Leave room for plan 13 to add an **Emulator Without Play
Services** section after section 5.

### 7. `package.json` (root)

After `"mobile:prebuild"`, add:

```json
"mobile:fdroid:build": "bash apps/mobile/fdroid/build.sh",
"mobile:fdroid:install": "bash apps/mobile/fdroid/install.sh",
```

### 8. `scripts/mobile/eas-build-pre-install.sh`

Header comment only: say it is also the package step of `apps/mobile/fdroid/build.sh`. No code
change.

### 9. `apps/mobile/APPS-MOBILE.md`

- In § Commands from repo root, after the existing fenced block, add a short paragraph and block:
  the free-software APK is built with `npm run mobile:fdroid:build` and installed with
  `npm run mobile:fdroid:install`; details in [fdroid/README.md](fdroid/README.md).
- In § Store identity isolation (`.next`) checklists, add one paragraph after the first
  paragraph: the free-software Android build (`MOBILE_ANDROID_FLAVOR=foss`) uses
  `com.podverse.fdroid`; it is built locally and never uploaded from this repo; see the README.

## Tests

No automated test. The recipe is a shell script whose own checks (identity, release manifest,
signature) fail the run. The operator runs it in the set's cumulative verification:
`npm run mobile:fdroid:build`, then `npm run mobile:fdroid:install` on a device or emulator
without the old F-Droid app. `run-expo-macos.sh` is exercised by the existing
`npm run mobile:e2e:android` step that Close already lists for plan 11.

## Release scratchpad

```markdown
## Local free-software Android APK

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` builds the free-software APK (`com.podverse.fdroid`, UnifiedPush, no Play Billing) from the monorepo without EAS or any signing key, checks its id, version code, release manifest, and signature, and writes it with `build-info.json` (size, SHA-256, per-phase wall time) to `.artifacts/mobile-fdroid/`. `npm run mobile:fdroid:install` puts it on a device and refuses, with an explanation, a phone that already has the F-Droid build of the old app. The APK carries a local debug signature and is not distributed.
- Who notices: contributors testing the free-software build on their own devices
- Operator steps: copy `apps/mobile/fdroid/build.env.example` to `~/.config/podverse/mobile-fdroid.env` and fill the public build values; after a recipe run, `npm run mobile:prebuild -- --clean` before the next dev Android run
```

## Out of scope

- The forbidden-library scan, the source import check, `DRIFT.md`, and the drift rule (area D).
- The `expo-notifications` Firebase dependency (area B). Until B lands, this APK still links
  `firebase-messaging`; it is a local test build either way.
- A free-software signing key, the GitHub Release job, and any store (deferred folders).
