**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 13 — Emulator without Play services for the free-software APK

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R36

## Runs after

12

## Goal

A third Android emulator slot, `Pixel_6_Pro_API_33_foss`, runs an AOSP system image with no
Google Play services, the setup most F-Droid users have. One root command creates it when
missing and boots it. The free-software APK from plan 12 installs there with
`npm run mobile:fdroid:install`, and the README lists the manual checks to run on it.

## What the code gives us

- `scripts/mobile/ensure-devices.sh` owns the device matrix: AVD names, `tune_android_avd_config`
  (RAM, cores, GPU, fast boot), `boot_android_avd` (boots, waits for `sys.boot_completed`, prints
  the serial on stdout, logs on stderr), and `ensure_android_avd`, which clones the E2E slots from
  `Pixel_6_Pro_API_33` and dies for any other missing AVD.
- Cloning cannot produce this slot: the manual AVD's image includes Google APIs. This slot is
  created from a different system image with `avdmanager`.
- Plan 12 adds `scripts/mobile/native-toolchain-env.sh` with `export_android_toolchain_env`
  (sets `ANDROID_HOME`, `JAVA_HOME`, and `PATH` with `cmdline-tools/latest/bin`). `avdmanager` and
  `sdkmanager` need `JAVA_HOME`.

## Decisions (settled; transcribe, do not reopen)

- **Image:** `system-images;android-33;default;<abi>`, `<abi>` = `arm64-v8a` when `uname -m` is
  `arm64` or `aarch64`, else `x86_64`. `default` is the AOSP image (no Google APIs, no Play Store).
  API 33 matches the other slots.
- **Hardware profile:** `pixel_6_pro`, then the same `tune_android_avd_config` as every other slot.
- **The script never downloads an image.** When the image is not installed, it stops and prints the
  `sdkmanager` command for the operator (a large download that asks for a license prompt).
- **The slot is not part of `e2e`, `manual-android`, or any Maestro run.** It is for the
  free-software APK by hand. Maestro coverage of the free-software build is out of scope.
- **Host bridges:** `boot_android_avd` already reverses the Metro and E2E API ports; harmless here
  and left as is.

## Files

scripts/mobile/ensure-devices.sh
package.json
.cursor/rules/mobile-ios-simulator.mdc
apps/mobile/fdroid/README.md
release-notes/scratchpad.md

## Steps

### 1. `scripts/mobile/ensure-devices.sh`

- Header usage: add `#   bash scripts/mobile/ensure-devices.sh foss-android`.
- Constants, after `E2E_ANDROID_TABLET_AVD`:

  ```bash
  # No Google Play services: AOSP image, for the free-software APK (com.podverse.fdroid).
  FOSS_ANDROID_AVD='Pixel_6_Pro_API_33_foss'
  FOSS_ANDROID_API=33
  ```

- `print_matrix`: add `  Free-software Android: ${FOSS_ANDROID_AVD} (no Play services; com.podverse.fdroid)`
  after the E2E Android tablet line. Change the heading line so it no longer claims one app id for
  every row: `Podverse mobile device matrix (app id ${APP_ID} unless noted)`.
- New function `foss_android_system_image` that echoes
  `system-images;android-${FOSS_ANDROID_API};default;<abi>` per the decision above.
- New function `create_foss_android_avd`:
  1. `source "$SCRIPT_DIR/native-toolchain-env.sh"` and `export_android_toolchain_env || exit 1`.
  2. `local image; image="$(foss_android_system_image)"`; the image directory is
     `${ANDROID_HOME}/${image//;//}` (semicolons → slashes). When that directory has no
     `system.img` (check `-f "$dir/system.img"`), `die` with:
     `System image ${image} is not installed. Install it, then re-run:` followed on the next line
     by `  sdkmanager "${image}"`.
  3. `local avdmanager="${ANDROID_HOME}/cmdline-tools/latest/bin/avdmanager"`; `die` when it is not
     executable, naming Android Studio › SDK Manager › SDK Tools › Android SDK Command-line Tools.
  4. `echo "Creating Android AVD ${FOSS_ANDROID_AVD} (${image})" >&2`, then
     `echo no | "$avdmanager" create avd --name "$FOSS_ANDROID_AVD" --package "$image" --device pixel_6_pro >/dev/null`
     (`echo no` answers the custom hardware profile prompt).
  5. `tune_android_avd_config "$FOSS_ANDROID_AVD"`.
- `ensure_android_avd`: before the final `die`, add a branch for `$FOSS_ANDROID_AVD` that calls
  `create_foss_android_avd` and returns 0. The existing-AVD branch at the top already tunes it.
- New mode, after `manual-android`:

  ```bash
  foss-android)
    [[ -x "$EMULATOR_BIN" ]] || die "Android emulator not found at ${EMULATOR_BIN}"
    serial="$(boot_android_avd "$FOSS_ANDROID_AVD")"
    echo "Free-software Android ready: ${FOSS_ANDROID_AVD} (${serial})"
    echo "Install the APK: npm run mobile:fdroid:install -- --serial ${serial}"
    ;;
  ```

- `tune-android`: after the tablet block, tune `$FOSS_ANDROID_AVD` when it exists (no message when
  it does not).
- Usage text in `*)`: add `foss-android` to the `manual-ios | manual-android | tune-android` line.

### 2. `package.json` (root)

After plan 12's `mobile:fdroid:install`, add:

```json
"mobile:fdroid:emulator": "bash scripts/mobile/ensure-devices.sh foss-android",
```

### 3. `.cursor/rules/mobile-ios-simulator.mdc`

Add a row to the matrix table after `Automated (E2E)`:

```markdown
| Free-software APK (no Play services) | — | `Pixel_6_Pro_API_33_foss` via `npm run mobile:fdroid:emulator`; install with `npm run mobile:fdroid:install` |
```

Add one sentence under the table: the free-software slot is never used for Expo dev runs or
Maestro; the APK it runs is `com.podverse.fdroid`, so it sits beside the dev app.

### 4. `apps/mobile/fdroid/README.md`

Add a section **Emulator Without Play Services** after **Install on a Device** (plan 12 left the
spot):

- `npm run mobile:fdroid:emulator` (**Mobile** tab) creates `Pixel_6_Pro_API_33_foss` on first run
  and boots it; the one-time `sdkmanager` install it asks for when the AOSP image is missing.
- Then `npm run mobile:fdroid:install -- --serial <serial printed by the emulator command>`.
- Manual checks, as a checklist, on that emulator against the API in the build values:
  - The app opens to Home with no Google Play services prompt or error.
  - Search finds a podcast; subscribing to it shows it under the subscriptions list.
  - An episode plays, pauses, and seeks; the notification media controls work.
  - Downloading an episode completes, and it plays with networking turned off.
  - More › Advanced lists the UnifiedPush section (distributor choice). With no distributor app
    installed it says so; it does not crash.
  - The membership checkout (`MembershipCheckoutPlans`) shows no Google Play purchase button.
- Record `apkBytes` and `totalSeconds` from `.artifacts/mobile-fdroid/build-info.json` with the
  result.

### 5. Release scratchpad

Append the entry below to `release-notes/scratchpad.md`.

## Tests

No automated test (device script). Operator check in the set's cumulative verification:
`npm run mobile:fdroid:emulator` on a host with the AOSP image, then the install and the README
checklist. `bash scripts/mobile/ensure-devices.sh print-matrix` shows the new row.

## Release scratchpad

```markdown
## Emulator without Play services for the free-software APK

- Surfaces: mobile (dev tooling)
- Change: `npm run mobile:fdroid:emulator` creates and boots `Pixel_6_Pro_API_33_foss`, an API 33 AOSP emulator with no Google Play services, and prints the install command for the free-software APK. It stops with the `sdkmanager` command when the AOSP system image is not installed. The slot is outside dev runs and Maestro.
- Who notices: contributors testing the free-software build
- Operator steps: once per machine, install the AOSP API 33 system image when the command asks for it
```

## Out of scope

- Maestro flows for the free-software APK.
- A UnifiedPush distributor on the emulator and an end-to-end push test (area B owns push).
