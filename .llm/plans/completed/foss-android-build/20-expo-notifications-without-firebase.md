**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 20 — `expo-notifications` without Firebase on the free-software APK

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R25, R26

## Runs after

12, 13

Plan 12 creates `apps/mobile/fdroid/build.sh` and `apps/mobile/fdroid/README.md`. Plan 13 adds the
emulator section and checklist to that README. Plan 10 edits `apps/mobile/vitest.config.ts`, and
12 already runs after 10.

## Goal

`npm run mobile:fdroid:build` produces an APK in which `expo-notifications` links no
`com.google.firebase:firebase-messaging`, declares no Firebase messaging service, and contains no
Firebase reference in its own code. Every `expo-notifications` API the free-software build uses
keeps working. The Play build, the iOS build, and every dev and E2E build stay byte-for-byte what
they are today, because the change happens only inside the free-software recipe.

This is the first option in the spike order of
`.llm/plans/active/alt-distribution/fdroid-flavor/00-BRIEF.md` § Why a flag is not enough: a patch
that drops `firebase-messaging` on this flavor. The second and third options are described in
§ If the operator's check fails; they are not implemented here.

## What the code says (facts this plan rests on)

Checked on 1 December 2026 against `expo-notifications` 58.1.5 (`apps/mobile/package-lock.json`).

- `node_modules/expo-notifications/android/build.gradle` has
  `implementation 'com.google.firebase:firebase-messaging:25.0.1'`.
- `android/src/main/AndroidManifest.xml` declares `.service.ExpoFirebaseMessagingService` with the
  `com.google.firebase.MESSAGING_EVENT` filter. It also declares `POST_NOTIFICATIONS` and
  `RECEIVE_BOOT_COMPLETED`, the `NotificationsService` receiver, and the forwarder activity. Those
  stay.
- Eleven files under `android/src/main/java/expo/modules/notifications/` reference Firebase:
  `service/ExpoFirebaseMessagingService.kt`, `service/interfaces/FirebaseMessagingDelegate.kt`,
  `service/delegates/FirebaseMessagingDelegate.kt`, `notifications/RemoteMessageSerializer.java`,
  `notifications/model/RemoteNotificationContent.kt`,
  `notifications/model/triggers/FirebaseNotificationTrigger.kt`,
  `notifications/NotificationSerializer.java`, `notifications/debug/DebugLogging.kt`,
  `tokens/PushTokenModule.kt`, `topics/TopicSubscriptionModule.kt`, plus the manifest. So a Gradle
  exclude alone does not compile; the sources have to change too.
- The non-Firebase code depends on the **companion object** of
  `service/delegates/FirebaseMessagingDelegate.kt` (token listeners, background task consumers,
  `runTaskManagerTasks`): `tokens/PushTokenModule.kt`,
  `notifications/background/BackgroundRemoteNotificationTaskConsumer.kt`,
  `service/delegates/ExpoHandlingDelegate.kt`. The companion keeps no Firebase types, so it stays.
- Expo consumes `expo-notifications` on Android as a **prebuilt AAR** from
  `node_modules/expo-notifications/local-maven-repo`. `expo-modules-autolinking`'s settings plugin
  uses the AAR whenever that directory exists (`hasPublicationRepository` in
  `expo-autolinking-settings-plugin/.../SettingsManager.kt`). Patching the sources changes nothing
  until that directory is gone, at which point Gradle compiles the module from source.
- The package's JavaScript calls `requireNativeModule(...)` at import time for every native module
  (`build/*Module.native.js`, `PushTokenManager.native.js`, `TopicSubscriptionModule.android.js`).
  `App.tsx` imports `expo-notifications` statically through `src/push/notificationRouting.ts`,
  `src/push/configureForegroundPushPresentation.ts`, `src/push/fcmTransport.ts`, and
  `src/downloads/autoDownloadBackgroundNotificationTask.ts`. So every module listed in
  `expo-module.config.json` must stay registered; the Firebase-backed ones are stubbed, not
  removed.
- The app's `expo-notifications` config plugin entry has no `icon`, `color`, or `defaultChannel`,
  so the plugin adds no `com.google.firebase.messaging.*` meta-data to the app manifest.

### R26 answered from the code: what "local notifications keep working" means here

No screen or job in `apps/mobile/src` posts a local notification on any build:
there is no `scheduleNotificationAsync`, `presentNotificationAsync`, or `getDevicePushTokenAsync`
call. The notifications a person sees from this app are FCM pushes (Play only, posted by
Firebase) and the media playback notification (Media3 in `podverse-media-engine`, which does not
use `expo-notifications` and is exempt from the Android 13 notification permission). Downloads use
`expo-file-system` with no notification.

On a UnifiedPush build, the app calls only these `expo-notifications` APIs:

| Call | Where | Runs on UnifiedPush |
| --- | --- | --- |
| Native module registration at import | every static import above | yes, at startup |
| `registerTaskAsync` | `registerAutoDownloadBackgroundNotificationTask` | yes, at startup |
| `getLastNotificationResponseAsync` | `notificationRouting.ts` | yes (`pushProvider !== 'none'`) |
| `addNotificationResponseReceivedListener` | `notificationRouting.ts` | yes |
| `getPermissionsAsync`, `requestPermissionsAsync`, `setNotificationChannelAsync` | `fcmTransport.ts` | no, FCM only |
| `setNotificationHandler` | `configureForegroundPushPresentation.ts` | no, FCM only |

So R26 holds when (1) those four startup calls still succeed, and (2) the module's
local-notification machinery (scheduler, presenter, channels, permissions, tap routing, boot
receiver) ships unchanged, so a later UnifiedPush connector can post and route notifications and
ask for the permission. The patch touches none of the files behind (2). The UnifiedPush permission
prompt does not exist today (the prompt is on the FCM path only); this plan does not add one.

## Decisions (settled; implement as written)

- **Removal, not replacement.** Firebase leaves `expo-notifications`; nothing replaces FCM in the
  module. UnifiedPush delivery is a separate concern and stays as it is.
- **Recipe-time patch, free-software build only.** The patch is applied by
  `apps/mobile/fdroid/build.sh` after dependencies are installed and before prebuild, and the
  pristine package is restored when the script exits, success or failure. No `patch-package`, no
  `postinstall`, no `apps/mobile/package.json` change, no config plugin. Play keeps the prebuilt
  AAR with FCM.
- **Source build by removing `local-maven-repo`** in the patched copy. Not
  `expo.autolinking.android.buildFromSource` in `apps/mobile/package.json`, which would change
  every Android build.
- **Backup and restore, not reverse-patch.** Before patching, copy the whole package directory to a
  `mktemp -d` directory; on exit, replace the package with that copy. A killed run leaves the tree
  patched; the next run detects that and stops with the fix (`npm run mobile:install`).
- **The patch is pinned to the installed version** by its file name,
  `apps/mobile/fdroid/patches/expo-notifications+58.1.5.patch`. The recipe refuses a mismatch, and a
  unit test fails on a mismatch with `apps/mobile/package-lock.json`, so an Expo upgrade surfaces in
  `npm --prefix apps/mobile run test` before anyone runs the recipe.
- **Exact context.** The recipe applies with `patch -p1 -E -N -F 0 -s`. Those flags exist in both
  GNU patch (the Nix shell) and macOS patch. A patch that needs fuzz fails.
- **Stub, do not unregister.** `PushTokenModule` and `TopicSubscriptionModule` stay registered
  under the same names. Their async functions reject with the module's existing error codes.
- **No JavaScript change.** Nothing the free-software build runs calls a stubbed function.
- **No new in-app control to post a test notification.** R26 is checked as described above. (See
  `## Decisions` in the step 04 final message; the operator may choose otherwise in Review.)
- **The recipe adds one manifest check:** the release manifest contains no `com.google.firebase`
  string. The full Gradle and APK scan stays in area D.

## Files

apps/mobile/fdroid/patches/expo-notifications+58.1.5.patch
apps/mobile/fdroid/expo-notifications-without-firebase.sh
apps/mobile/fdroid/expoNotificationsPatch.test.ts
apps/mobile/fdroid/build.sh
apps/mobile/fdroid/README.md
apps/mobile/vitest.config.ts
.cursor/skills/mobile-fdroid-flavors/SKILL.md
release-notes/scratchpad.md

## Steps

### 1. Write the patch

Work from a pristine copy so the diff is exact. From the repo root:

```bash
rm -rf /tmp/expo-notifications-patch && mkdir -p /tmp/expo-notifications-patch
cp -R apps/mobile/node_modules/expo-notifications /tmp/expo-notifications-patch/a
cp -R apps/mobile/node_modules/expo-notifications /tmp/expo-notifications-patch/b
```

First confirm `apps/mobile/node_modules/expo-notifications/package.json` says `58.1.5` and that
`android/build.gradle` still contains the `firebase-messaging` line. If either is false, run
`npm run mobile:install` (**Mobile** tab) and start again.

Edit only `b/android/`. Paths below are relative to
`b/android/src/main/java/expo/modules/notifications/` unless they start with `android/`.

1. `android/build.gradle`: delete the comment line that starts
   `// release notes in https://firebase.google.com/support/release-notes/android`, the
   `implementation 'com.google.firebase:firebase-messaging:25.0.1'` line, and one of the two blank
   lines around them, so one blank line separates the `lifecycle`/`coroutines` group from
   `ShortcutBadger`.
2. `android/src/main/AndroidManifest.xml`: delete the whole
   `<service android:name=".service.ExpoFirebaseMessagingService" …>…</service>` element and the
   blank line after it. Leave both permissions, the receiver, and the activity.
3. Delete these files: `service/ExpoFirebaseMessagingService.kt`,
   `service/interfaces/FirebaseMessagingDelegate.kt`, `notifications/RemoteMessageSerializer.java`,
   `notifications/model/RemoteNotificationContent.kt`,
   `notifications/model/triggers/FirebaseNotificationTrigger.kt`.
4. `service/delegates/FirebaseMessagingDelegate.kt`:
   - Class line becomes `open class FirebaseMessagingDelegate(protected val context: Context) {`
     (drop the `: FirebaseMessagingDelegate` interface).
   - Keep the `companion object` byte-for-byte.
   - Delete everything after the companion inside the class: `onNewToken`, `onMessageReceived`,
     `createNotification`, `getNotificationIdentifier`, `createNotificationRequest`,
     `onDeletedMessages`, and their KDoc.
   - Delete exactly these imports: `com.google.firebase.messaging.RemoteMessage`,
     `…notifications.RemoteMessageSerializer`, `…notifications.debug.DebugLogging`,
     `…notifications.interfaces.INotificationContent`, `…notifications.model.Notification`,
     `…notifications.model.NotificationRequest`, `…notifications.model.RemoteNotificationContent`,
     `…notifications.model.triggers.FirebaseNotificationTrigger`, `…service.NotificationsService`,
     `…service.interfaces.FirebaseMessagingDelegate`. Keep `Context`, `Bundle`,
     `TaskServiceProviderHelper`, `BackgroundRemoteNotificationTaskConsumer`,
     `FirebaseTokenListener`, and `java.util.*`.
5. `notifications/NotificationSerializer.java`: delete the imports
   `com.google.firebase.messaging.RemoteMessage` and
   `expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger`. In
   `toBundle(NotificationRequest request)`, delete the
   `if (requestTrigger instanceof FirebaseNotificationTrigger trigger) { … } else` branch so the
   block begins `if (` with the existing `SchedulableNotificationTrigger || ChannelAwareTrigger ||
   requestTrigger == null` condition and its body unchanged. Leave the `isValidJSONString` static
   import (still used further down) and every other import.
6. `notifications/handling/NotificationsHandler.kt`: delete the
   `…notifications.model.RemoteNotificationContent` import. In `onNotificationReceived`, delete
   `val content = notification.notificationRequest.content` and the
   `if (content is RemoteNotificationContent && content.isDataOnly) { … return }` block with its
   comments. The function then goes straight from `val context = …` to `val task = …`.
7. `notifications/debug/DebugLogging.kt`: delete the `com.google.firebase.messaging.RemoteMessage`
   import and the whole `logRemoteMessage` function.
8. `tokens/PushTokenModule.kt`:
   - Delete the `com.google.firebase.messaging.FirebaseMessaging` import and the private
     `getFirebaseMessagingInstance` function.
   - Add `private const val NO_FCM_MESSAGE = "Device push tokens need Firebase Cloud Messaging, which this build leaves out."`
     beside the other constants.
   - `getDevicePushTokenAsync` body becomes
     `promise.reject(REGISTRATION_FAIL_CODE, NO_FCM_MESSAGE, null)`.
   - `unregisterForNotificationsAsync` body becomes
     `promise.reject(UNREGISTER_FOR_NOTIFICATIONS_FAIL_CODE, NO_FCM_MESSAGE, null)`.
   - Keep the class, `FirebaseTokenListener`, `onNewToken`, `Name`, `Events`, `OnCreate`,
     `OnDestroy`, and both function names and signatures.
9. `topics/TopicSubscriptionModule.kt`: delete the `FirebaseMessaging` import. Add
   `private const val NO_FCM_MESSAGE = "Topic subscriptions need Firebase Cloud Messaging, which this build leaves out."`.
   `subscribeToTopicAsync` rejects with `TOPIC_SUBSCRIBE_FAIL_CODE`, `unsubscribeFromTopicAsync`
   with `TOPIC_UNSUBSCRIBE_FAIL_CODE`, both with `NO_FCM_MESSAGE` and `null`. Signatures unchanged.

Do not add comments to the patched files; they are vendor code. Do not touch `local-maven-repo`,
`build/`, `plugin/`, `ios/`, `src/`, or `expo-module.config.json`.

Self-checks before writing the patch (read-only, not tests):

- `grep -rn "com.google.firebase\|com.google.android.gms\|RemoteMessage\|FirebaseNotificationTrigger\|RemoteNotificationContent\|RemoteMessageSerializer\|ExpoFirebaseMessagingService\|interfaces.FirebaseMessagingDelegate" /tmp/expo-notifications-patch/b/android --include='*.kt' --include='*.java' --include='*.xml' --include='*.gradle'`
  prints only KDoc lines (`SoundResolver.kt`, `INotificationContent.kt` mention
  `[RemoteNotificationContent]` in comments; leave them). Any code hit means an edit is missing.
- Read each edited file once more for unbalanced braces.

Generate and place the patch:

```bash
cd /tmp/expo-notifications-patch && diff -ruN a/android b/android > expo-notifications+58.1.5.patch; cd -
mkdir -p apps/mobile/fdroid/patches
cp /tmp/expo-notifications-patch/expo-notifications+58.1.5.patch apps/mobile/fdroid/patches/
patch --dry-run -p1 -E -N -F 0 -s -d apps/mobile/node_modules/expo-notifications -i "$PWD/apps/mobile/fdroid/patches/expo-notifications+58.1.5.patch"
```

`diff` exits 1 when files differ; that is expected. The dry run must print nothing and exit 0. It
changes nothing on disk. Delete `/tmp/expo-notifications-patch` afterwards.

### 2. `apps/mobile/fdroid/expo-notifications-without-firebase.sh` (new, sourced)

Same conventions as `scripts/mobile/native-toolchain-env.sh` from plan 12: sourced, defines
functions and three globals, no `set -e`, no `exit`; functions print to stderr and `return 1`.
Header comment: what the two functions do (patch `expo-notifications` so the free-software APK
carries no Firebase, then put the installed package back), that `build.sh` is the only caller, and
that the patch file name carries the `expo-notifications` version it was written against.

Globals: `EXPO_NOTIFICATIONS_PKG_DIR`, `EXPO_NOTIFICATIONS_BACKUP_DIR`,
`EXPO_NOTIFICATIONS_PATCH_FILE` (all empty until `apply` sets them).

`apply_expo_notifications_without_firebase <mobile_dir> <patch_dir>`, in order:

1. `EXPO_NOTIFICATIONS_PKG_DIR="$1/node_modules/expo-notifications"`. Missing directory → error
   naming it and `npm run mobile:install`.
2. Exactly one `"$2"/expo-notifications+*.patch` must exist (a glob into an array; zero or several →
   error listing what was found). Expected version = the text between `+` and `.patch` in the
   basename.
3. Installed version from `node -p "require('$EXPO_NOTIFICATIONS_PKG_DIR/package.json').version"`.
   Mismatch → error: `apps/mobile/fdroid/patches/<basename> targets expo-notifications <expected>, but <installed> is installed. Regenerate the patch (apps/mobile/fdroid/README.md, Notifications Without Firebase).`
4. Pristine check: `local-maven-repo` exists and `android/build.gradle` contains
   `com.google.firebase:firebase-messaging`. Otherwise → error: `node_modules/expo-notifications is already modified, most likely by an interrupted free-software build. Run npm run mobile:install, then build again.`
5. `EXPO_NOTIFICATIONS_BACKUP_DIR="$(mktemp -d)"`, then
   `cp -R "$EXPO_NOTIFICATIONS_PKG_DIR" "$EXPO_NOTIFICATIONS_BACKUP_DIR/expo-notifications"`.
6. `patch -p1 -E -N -F 0 -s -d "$EXPO_NOTIFICATIONS_PKG_DIR" -i "<absolute patch path>"`. Failure →
   error that the patch did not apply cleanly and must be regenerated.
7. `rm -rf "$EXPO_NOTIFICATIONS_PKG_DIR/local-maven-repo"`, so Gradle compiles the patched
   sources.
8. Post-check: `grep -rln 'com\.google\.firebase\|com\.google\.android\.gms' "$EXPO_NOTIFICATIONS_PKG_DIR/android" --include='*.kt' --include='*.java' --include='*.xml' --include='*.gradle'`
   must print nothing. Any hit → error listing the files.
9. `EXPO_NOTIFICATIONS_PATCH_FILE="<basename>"` and print one line:
   `expo-notifications: Firebase removed with <basename>; the installed package is restored when this script exits.`

`restore_expo_notifications`: when `EXPO_NOTIFICATIONS_BACKUP_DIR` is non-empty and
`"$EXPO_NOTIFICATIONS_BACKUP_DIR/expo-notifications"` exists, `rm -rf` the package directory, `mv`
the backup back, remove the temp directory, clear the variable, and print
`expo-notifications: restored the installed package.` Otherwise do nothing. Safe to call twice.

### 3. `apps/mobile/fdroid/build.sh` (edit plan 12's script)

- After the line that sources `native-toolchain-env.sh`, source
  `"$SCRIPT_DIR/expo-notifications-without-firebase.sh"`.
- At the start of the `prebuild` phase, before the `npm … run prebuild` line:

  ```bash
  trap restore_expo_notifications EXIT
  apply_expo_notifications_without_firebase "$MOBILE_DIR" "$SCRIPT_DIR/patches" || exit 1
  ```

  This runs after the install phase (and its `npm ci`, which would undo the patch), and with
  `--no-install` too.
- Checks phase, directly after plan 12's release-manifest checks and before the line that marks
  where the dependency scan goes: fail when the same `aapt2 dump xmltree` output contains
  `com.google.firebase`. Message: `The release manifest still names a Firebase component. The expo-notifications patch should have removed it.` When plan 12's manifest check does not keep
  the `xmltree` output in a variable, change it to capture the output once
  (`MANIFEST_XML="$("$AAPT2" dump xmltree …)"`) and run its checks and this one against that
  variable.
- The restore must run only after the Gradle phase, because Gradle compiles the patched copy. The
  `EXIT` trap gives that order; do not call `restore_expo_notifications` anywhere else.
- `build-info.json`: add `expoNotificationsPatch` (the value of `EXPO_NOTIFICATIONS_PATCH_FILE`)
  after `signing`.
- Header comment: one added sentence that the build patches `expo-notifications` to drop Firebase
  and restores the installed package on exit.

### 4. `apps/mobile/fdroid/expoNotificationsPatch.test.ts` (new, vitest)

Node-only, same style as `apps/mobile/fossNativeModules.test.ts` (`node:fs`, `node:path`,
`__dirname`). No type assertions: parse JSON into `unknown` and narrow with a local
`isRecord` guard.

`describe('free-software expo-notifications patch', …)`:

- `it('targets the expo-notifications version in package-lock.json', …)`: exactly one file in
  `fdroid/patches/` matches `/^expo-notifications\+(.+)\.patch$/`; its version equals
  `packages['node_modules/expo-notifications'].version` from `apps/mobile/package-lock.json`.
- `it('removes firebase-messaging and adds no Google library', …)`: the patch text has a line
  starting with `-` that contains `com.google.firebase:firebase-messaging`, a line starting with
  `-` that contains `ExpoFirebaseMessagingService`, and no line starting with `+` that contains
  `com.google.firebase` or `com.google.android.gms`.

### 5. `apps/mobile/vitest.config.ts`

- Add `'fdroid/expoNotificationsPatch.test.ts'` to `include`, directly after
  `'fossNativeModules.test.ts'` and plan 10's two entries beside it.
- Header comment module list: add one clause, "the free-software `expo-notifications` patch matches
  the installed version and adds no Google library (`fdroid/expoNotificationsPatch.test.ts`)".

### 6. `apps/mobile/fdroid/README.md`

Add a section **Notifications Without Firebase** after **Signing** and before **Reuse by Later
Lanes**:

- What the build does: applies `patches/expo-notifications+<version>.patch`, compiles that module
  from source, and restores `node_modules/expo-notifications` on exit. Play, iOS, dev, and E2E builds
  never see the patch.
- What leaves: the Firebase messaging service, device push tokens, and topic subscriptions (those
  calls reject in this build).
- What stays: scheduling and showing local notifications, notification channels, the notification
  permission request, tap routing, and the boot receiver. The media playback notification comes
  from the media engine and is unaffected.
- If a run was interrupted: `npm run mobile:install` restores the package.
- **Regenerating the patch** after an `expo-notifications` update: the copy, edit, `diff -ruN`,
  and `patch --dry-run` steps from step 1 of this plan, written as contributor instructions (no
  plan reference), with the list of files the patch edits and deletes. Rename the file to the new
  version; `npm --prefix apps/mobile run test` fails until the name matches.
- When a regenerated patch cannot keep the local-notification files untouched, or the module stops
  building without Firebase: record it in `DRIFT.md` (this folder) and do not hand the APK to
  anyone.

In plan 13's **Emulator Without Play Services** checklist, add two items after the app-opens item:

- `adb -s <serial> logcat -d -s ReactNativeJS:*` shows no
  `[auto-download] failed to register background notification task` and no
  `Cannot find native module` line.
- `adb -s <serial> shell dumpsys package com.podverse.fdroid | grep POST_NOTIFICATIONS` lists the
  permission.

### 7. `.cursor/skills/mobile-fdroid-flavors/SKILL.md`

- Register row `expo-notifications` Android `firebase-messaging`: keep the first two cells. FOSS
  status: `Not FOSS-clean as published`. Flavor gating:
  `Play keeps it. npm run mobile:fdroid:build applies apps/mobile/fdroid/patches/expo-notifications+<version>.patch, which drops the dependency, the FCM service, push tokens, and topics, compiles the module from source, and restores node_modules on exit. Local notification APIs, channels, the permission request, and tap routing stay. Regenerate the patch when the version changes.`
  (Backticks around paths and commands, as in the other rows.)
- § F-Droid build gate, item 3: replace the `expo-notifications still fails this check …` sentences
  with: `expo-notifications passes only through the recipe's patch. A prebuild with MOBILE_ANDROID_FLAVOR=foss outside npm run mobile:fdroid:build still links Firebase through it.`
  Leave the rest of that section to area D's plan.
- § LLM guidance: add a bullet: `Code the free-software build runs must not call getDevicePushTokenAsync, unregisterForNotificationsAsync, or the topic APIs of expo-notifications; they reject there.`
- Re-align the register table so its pipes line up (the table is padded today), using Prettier on
  that file only: `./node_modules/.bin/prettier --write .cursor/skills/mobile-fdroid-flavors/SKILL.md`.

### 8. Release scratchpad

Append the entry in § Release scratchpad to `release-notes/scratchpad.md` (or put it in the final
message when this prompt shares a phase with others).

## Tests

- `apps/mobile/fdroid/expoNotificationsPatch.test.ts` (new, vitest): the patch matches the locked
  `expo-notifications` version, removes `firebase-messaging` and the FCM service, and adds no
  Google library.

No Maestro flow. Nothing on screen changes, and the free-software APK is not in the Maestro device
matrix. The proof that the patched module compiles and starts is the operator's
`npm run mobile:fdroid:build` and the emulator checklist (plan 13 plus the two items above).

## Release scratchpad

```markdown
## Free-software APK drops Firebase from expo-notifications

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` patches `expo-notifications` for the free-software APK only. That APK no longer links `com.google.firebase:firebase-messaging` or declares the Firebase messaging service; device push tokens and topic subscriptions reject there. Local notification support (scheduling, channels, the permission request, tap routing) stays, and the recipe restores the installed package when it exits. The recipe also fails when the release manifest names a Firebase component, and `build-info.json` records the patch file. Play, iOS, dev, and E2E builds are unchanged and keep FCM.
- Who notices: contributors building the free-software APK; nobody using a shipped build
- Operator steps: when `expo-notifications` is upgraded, regenerate `apps/mobile/fdroid/patches/expo-notifications+<version>.patch` (steps in `apps/mobile/fdroid/README.md`); mobile unit tests fail until the file name matches the installed version
```

## If the operator's check fails

The implementing agent cannot compile Android. When the operator's build fails in Gradle or R8, or
the emulator checklist shows a crash or a missing native module:

1. Fix the patch when the error names a file this plan edits (a missed reference, a brace). That is
   still option 1.
2. If the module cannot be made to compile without Firebase, option 2 is a separate plan: unlink
   `expo-notifications` on the free-software flavor in `apps/mobile/fossNativeModules.js`, and move
   every static `expo-notifications` import on the startup path (`notificationRouting.ts`,
   `configureForegroundPushPresentation.ts`, `fcmTransport.ts`,
   `autoDownloadBackgroundNotificationTask.ts`) behind a function-scoped `require`, the way
   `src/push/firebaseNativeModules.ts` loads Firebase, because the package throws at import when its
   native module is absent. Local notifications would then need a small Android notification path
   of our own.
3. If that also fails, stop. Record the user-visible loss in `apps/mobile/fdroid/DRIFT.md` and do
   not hand out a binary that links Firebase under a free-software name.

## Out of scope

- Remote push on the free-software build. UnifiedPush delivery, a UnifiedPush connector, and a
  notification permission prompt on the UnifiedPush path are not part of this plan.
- The full Gradle and APK scan, the source import check, and `DRIFT.md` (area D). Other non-free
  libraries the scan may find are D's.
- Any change to the Play or iOS notification path.
