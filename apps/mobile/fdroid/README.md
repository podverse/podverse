# Free-Software Android APK

## What This Builds

A free-software Android APK. Its application id is `com.podverse.fdroid`, the F-Droid id of the
old app. The version code is `major * 1000000 + minor * 1000 + patch` from the version in
`apps/mobile/package.json`, and it must be greater than 105004 (the last version code of that
old app).

Push is UnifiedPush, not FCM. Membership is purchased on the website. There is no Play Billing.

This APK is not published to F-Droid or a public app store. Pre-public CI may attach test-only
artifacts to a staging GitHub prerelease; they are not for public testers and will be removed
later. Play and iOS stay `com.podverse.app.next`.

## Prerequisites

- Android SDK with platform-tools and build-tools
- JDK 17 or newer. Android Studio's bundled JBR is found automatically
- Node from the repo dev shell

No EAS login. An external keystore is optional locally and used for CI signing; see Signing.

## Build Values

Copy the template and fill the public values:

```bash
cp apps/mobile/fdroid/build.env.example ~/.config/podverse/mobile-fdroid.env
```

Those values are the same `EXPO_PUBLIC_*` values the internal/alpha environment holds. The file
lives outside the repo, and outside `dev/env-overrides/local/`, so a deployed API URL is not
applied to the dev app env. The API URL must be `https://` and include `/api/v2`.

The recipe sets the flavor, the push provider, and billing. Keys for those in the env file are
ignored. `--env-file <path>` selects a different file. The default is
`~/.config/podverse/mobile-fdroid.env`.

## Build

From the repo root, on the **Mobile** tab:

```bash
npm run mobile:fdroid:build
```

Flags:

- `--env-file <path>` — build values file. Default `~/.config/podverse/mobile-fdroid.env`
- `--abi <arm64-v8a|armeabi-v7a|x86_64|x86|all>` — default `arm64-v8a`. `all` builds the
  universal APK
- `--no-install` — skip dependency installs when the tree is already installed

The run fails unless the APK's application id, version code, and version name match this repo,
the release manifest names a network security config and does not set cleartext traffic on,
`apksigner` accepts the signature, and the dependency scan described below.

Output is under `.artifacts/mobile-fdroid/` (gitignored):

- `podverse-fdroid-<versionName>-<versionCode>-<abiLabel>.apk`
- `build-info.json` for the latest run

Fields that matter in `build-info.json`:

- `apkBytes` — APK size in bytes
- `totalSeconds` — wall time of the run
- `phaseSeconds` — `install`, `prebuild`, `gradle`, and `checks`
- `signing` — `debug-keystore` or `external-keystore`
- `signerSha256` — public certificate fingerprint only

## Manual Internal GitHub Build (Test-Only)

`.github/workflows/publish-foss-apk.yml` runs only on `workflow_dispatch` for `target=internal`
(alpha API/config). It builds `arm64-v8a` on `ubuntu-latest`, uploads the APK as workflow
artifact `podverse-foss-apk-internal` (14 days), and attaches `podverse-foss-arm64-v8a.apk` to
the dedicated prerelease `foss-internal` by default or to an existing tag passed as
`release_tag`. It is pre-public for CI setup and decision-making: not for public testers, no
F-Droid or store submission, and test assets are removed later. A future manual `public` target
will use public config matching beta/production and waits for the public gate.

Repository setup (names only; never commit values):

- Variables `FOSS_ANDROID_API_BASE_URL` (required, `https://` and `/api/vN`, internal/alpha
  config) and `FOSS_ANDROID_WEB_BASE_URL` (required internal/alpha web URL).
- Secrets `FOSS_ANDROID_TEST_KEYSTORE_BASE64`, `FOSS_ANDROID_TEST_KEYSTORE_PASSWORD`, and
  `FOSS_ANDROID_TEST_KEY_PASSWORD`; variable `FOSS_ANDROID_TEST_KEY_ALIAS` hold the dedicated
  test keystore. These are separate from the future release-key names.

The workflow writes a temporary env file, decodes the keystore to a runner temp path, cleans
both up, and reports APK size, wall time, signer fingerprint, and build info in the job summary.

## Install on a Device

```bash
npm run mobile:fdroid:install
npm run mobile:fdroid:install -- --serial emulator-5556
npm run mobile:fdroid:install -- --apk <path>
```

It installs where no `com.podverse.fdroid` exists. It is refused over the old F-Droid app, by
design. Do not uninstall the old app on a phone whose data you want to keep. The script never
uninstalls anything. Use a device or emulator that does not have the old app.

## Emulator Without Play Services

`npm run mobile:fdroid:emulator` (**Mobile** tab) creates `Pixel_6_Pro_API_33_foss` on the first
run and boots it. The image is AOSP API 33, with no Google Play services. When that image is not
installed, the command stops and prints the one-time `sdkmanager` install. That install asks for
a license.

Then install the APK on the serial the emulator command printed:

```bash
npm run mobile:fdroid:install -- --serial <serial>
```

Manual checks on that emulator, against the API in the build values:

- [ ] The app opens to Home with no Google Play services prompt or error.
- [ ] `adb -s <serial> logcat -d -s ReactNativeJS:*` shows no
      `[auto-download] failed to register background notification task` and no
      `Cannot find native module` line.
- [ ] `adb -s <serial> shell dumpsys package com.podverse.fdroid | grep POST_NOTIFICATIONS`
      lists the permission.
- [ ] Search finds a podcast; subscribing to it shows it under the subscriptions list.
- [ ] An episode plays, pauses, and seeks; the notification media controls work.
- [ ] Downloading an episode completes, and it plays with networking turned off.
- [ ] More › Advanced lists the UnifiedPush section (distributor choice). With no distributor
      app installed it says so; it does not crash.
- [ ] The membership checkout (`MembershipCheckoutPlans`) shows no Google Play purchase button.

Record `apkBytes` and `totalSeconds` from `.artifacts/mobile-fdroid/build-info.json` with the
result.

## Back to Dev Builds

This recipe replaces `apps/mobile/android` with the free-software project. Before the next dev
Android run:

```bash
npm run mobile:prebuild -- --clean
```

Then `npm run mobile:android`.

## Signing

By default the APK is signed with the debug keystore from the generated project. Anyone can
produce that signature, so debug-signed APKs stay on our own devices.

To sign with an external keystore, export all four values together:

- `FOSS_ANDROID_KEYSTORE_PATH` — path to a keystore outside git
- `FOSS_ANDROID_KEYSTORE_PASSWORD`
- `FOSS_ANDROID_KEY_ALIAS`
- `FOSS_ANDROID_KEY_PASSWORD`

The recipe then points Gradle's release build at that keystore, signs with APK Signature Scheme
v2 and v3 without v1, and fails if only some values are set. `build-info.json` records
`signing: "external-keystore"` and the public `signerSha256`. Never commit a keystore or
password. The CI workflow uses a dedicated test keystore; discard it before public release. The
final release key and replacing the old F-Droid app in place remain later operator steps
described in [14-fdroid.md](/docs/proposals/v4-to-v5-migration/14-fdroid.md).

## Notifications Without Firebase

`npm run mobile:fdroid:build` applies `patches/expo-notifications+<version>.patch`, compiles that
module from source, and restores `node_modules/expo-notifications` when the script exits. Play,
iOS, dev, and E2E builds never see the patch.

The Firebase messaging service, device push tokens, and topic subscriptions leave this build.
Those calls reject.

Scheduling and showing local notifications, notification channels, the notification permission
request, tap routing, and the boot receiver stay. The media playback notification comes from the
media engine and is unaffected.

If a run was interrupted, restore the package:

```bash
npm run mobile:install
```

### Regenerating the Patch

After an `expo-notifications` update, name the patch file for the new version.
`npm --prefix apps/mobile run test` fails until that name matches the installed version.

Confirm `apps/mobile/node_modules/expo-notifications/package.json` is that version and that
`android/build.gradle` still contains `com.google.firebase:firebase-messaging`. If either is
false, run `npm run mobile:install` on the **Mobile** tab and start again.

Copy the installed package twice, from the repo root:

```bash
rm -rf /tmp/expo-notifications-patch && mkdir -p /tmp/expo-notifications-patch
cp -R apps/mobile/node_modules/expo-notifications /tmp/expo-notifications-patch/a
cp -R apps/mobile/node_modules/expo-notifications /tmp/expo-notifications-patch/b
```

Edit only `/tmp/expo-notifications-patch/b/android/`. Paths below are relative to
`b/android/src/main/java/expo/modules/notifications/` unless they start with `android/`. Do not
add comments. Do not touch `local-maven-repo`, `build/`, `plugin/`, `ios/`, `src/`, or
`expo-module.config.json`.

The patch edits these files:

- `android/build.gradle` — delete the Firebase release-notes comment, the
  `com.google.firebase:firebase-messaging` dependency, and one of the blank lines around them,
  so one blank line separates the coroutines dependency from `ShortcutBadger`.
- `android/src/main/AndroidManifest.xml` — delete the `ExpoFirebaseMessagingService` service
  element and the blank line after it. Leave both permissions, the receiver, and the activity.
- `service/delegates/FirebaseMessagingDelegate.kt` — the class line is
  `open class FirebaseMessagingDelegate(protected val context: Context) {`, with no interface.
  Keep the companion object unchanged. Delete every method after the companion, and delete the
  Firebase, remote-message, and interface imports. Keep `Context`, `Bundle`,
  `TaskServiceProviderHelper`, `BackgroundRemoteNotificationTaskConsumer`, `FirebaseTokenListener`,
  and `java.util.*`.
- `notifications/NotificationSerializer.java` — delete the `RemoteMessage` and
  `FirebaseNotificationTrigger` imports. In `toBundle(NotificationRequest request)`, delete the
  `FirebaseNotificationTrigger` branch so the condition is the existing
  `SchedulableNotificationTrigger || ChannelAwareTrigger || requestTrigger == null` check, body
  unchanged.
- `notifications/handling/NotificationsHandler.kt` — delete the `RemoteNotificationContent`
  import and the data-only early return in `onNotificationReceived`, so the function goes from
  the context read to creating the handler task.
- `notifications/debug/DebugLogging.kt` — delete the `RemoteMessage` import and
  `logRemoteMessage`.
- `tokens/PushTokenModule.kt` — delete the `FirebaseMessaging` import and
  `getFirebaseMessagingInstance`. `getDevicePushTokenAsync` rejects with
  `E_REGISTRATION_FAILED`, and `unregisterForNotificationsAsync` rejects with
  `E_UNREGISTER_FOR_NOTIFICATIONS_FAILED`. Both use
  `Device push tokens need Firebase Cloud Messaging, which this build leaves out.`
- `topics/TopicSubscriptionModule.kt` — delete the `FirebaseMessaging` import.
  `subscribeToTopicAsync` rejects with `E_TOPIC_SUBSCRIBE_FAILED`, and
  `unsubscribeFromTopicAsync` rejects with `E_TOPIC_UNSUBSCRIBE_FAILED`. Both use
  `Topic subscriptions need Firebase Cloud Messaging, which this build leaves out.`

The patch deletes these files:

- `service/ExpoFirebaseMessagingService.kt`
- `service/interfaces/FirebaseMessagingDelegate.kt`
- `notifications/RemoteMessageSerializer.java`
- `notifications/model/RemoteNotificationContent.kt`
- `notifications/model/triggers/FirebaseNotificationTrigger.kt`

A search of the edited `android/` tree for `com.google.firebase`, `com.google.android.gms`,
`RemoteMessage`, `FirebaseNotificationTrigger`, `RemoteNotificationContent`,
`RemoteMessageSerializer`, `ExpoFirebaseMessagingService`, and
`interfaces.FirebaseMessagingDelegate` should print only the KDoc mentions of
`RemoteNotificationContent` in `SoundResolver.kt` and `INotificationContent.kt`.

Write the patch. `diff` exits 1 when the trees differ. The dry run prints nothing and exits 0.
Delete any older `expo-notifications+*.patch` so one file remains, named for the new version.
Remove the temporary copy afterwards.

```bash
cd /tmp/expo-notifications-patch && diff -ruN a/android b/android > expo-notifications+<version>.patch; cd -
mkdir -p apps/mobile/fdroid/patches
cp /tmp/expo-notifications-patch/expo-notifications+<version>.patch apps/mobile/fdroid/patches/
patch --dry-run -p1 -E -N -F 0 -s -d apps/mobile/node_modules/expo-notifications -i "$PWD/apps/mobile/fdroid/patches/expo-notifications+<version>.patch"
rm -rf /tmp/expo-notifications-patch
```

When a regenerated patch cannot keep the local-notification files untouched, or the module stops
building without Firebase, record it in `DRIFT.md` in this folder and do not hand the APK to
anyone.

## Dependency Scan

The checks phase runs `scanDependencies.js` on Gradle's `releaseRuntimeClasspath`, on
`classes*.dex` inside the APK, and on the release manifest.

The build stops when that graph contains Firebase, Play Services, Play Billing, Play Core, ML Kit,
Crashlytics, or an ad SDK. In the manifest, `com.google.android.gms.car.application` is the
Android Auto descriptor and is the one allowed `com.google.android.gms` string.

The build prints Play Install Referrer when it is present and still finishes. It records how many
`local-maven-repo` directories it saw. Both are described in [DRIFT.md](DRIFT.md).

`build-info.json` includes `dependencyScan`. The full JSON is also
`.artifacts/mobile-fdroid/dependency-scan.json`.

A dependency added later that would fail this scan has to be removed in that same change, or named
under Open blockers in `DRIFT.md`.

## Reuse by Later Lanes

A GitHub Release attachment, IzzyOnDroid, and an F-Droid build recipe run this script and read
`build-info.json`. None of them is set up yet. A Linux runner works because the script uses only
`ANDROID_HOME`, `JAVA_HOME`, Node, and npm.
