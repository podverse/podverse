# Free-software Android drift

Last policy re-read: 2026-12-01

Pages re-read: Inclusion Policy, Anti-Features, Build Metadata Reference, Reproducible Builds,
App Developer FAQ, Submitting Quick Start, fdroid/admin 699 (encourages disclosure). AI flag
proposals 3211 and 3403 are closed and added no flag.

## Accepted differences

- Remote push is UnifiedPush. FCM is not in this binary. With no UnifiedPush distributor
  installed, remote push does not arrive. The rest of the app works.
- Membership purchase opens the website. Play Billing is not in this binary. There is no Play
  purchase sheet.
- Play in-app updates are absent. This binary does not download an APK.
- Local notifications stay: scheduling, channels, the permission request, and tap routing.
  `npm run mobile:fdroid:build` patches `expo-notifications` so this APK does not link
  `com.google.firebase:firebase-messaging`, then restores the installed package when the script
  exits. Device push tokens and topic subscriptions reject in this binary. Play, iOS, dev, and
  E2E builds keep FCM.
- The Android Auto media descriptor stays. The manifest name
  `com.google.android.gms.car.application` points at `automotive_app_desc.xml` in
  `podverse-media-engine`. That string is not the Play Services library. Phone playback does not
  need a Play Services host.

## Open blockers

Pre-public CI test artifacts are not public distribution and do not resolve these blockers.

### Play Install Referrer

`expo-application` declares `com.android.installreferrer:installreferrer:2.2` on its Android
`implementation` line. `expo-notifications` depends on `expo-application`, and this binary still
links `expo-notifications`. The dependency scan prints the coordinate when
`releaseRuntimeClasspath` contains it. The scan does not fail the local recipe for it. This is
not an accepted difference. Remove the declaration, or record an operator override, before anyone
outside this project receives the APK.

### Prebuilt Expo Android binaries

A clean `npm run mobile:install` tree has 21 `local-maven-repo` directories under
`apps/mobile/node_modules`. The recipe deletes the one inside `expo-notifications` so that module
compiles from the patched sources, and the scan's recorded count during the build is one lower.
The other modules still resolve prebuilt binaries. A later F-Droid listing needs those modules
built from source. The count does not fail the local recipe.

### If the expo-notifications patch cannot be kept

This is not a scan failure while the patch builds. The recipe's approach is the patch above. If
that patch cannot compile, or local notification support cannot be kept, the next approach is a
separate change: unlink `expo-notifications` on this flavor and load it lazily, with a small
Android notification path of our own. If that also fails, add the user-visible loss in this
section and do not hand out a binary that links Firebase under `com.podverse.fdroid`.

## Patch notes for a release branch

- (none, while the same commit builds)

## History

- 2026-12-01 — Policy pages re-read. Opened this file with the accepted differences and the
  open blockers above.
- 2026-12-15 — `@getalby/sdk` and `nostr-tools` are JavaScript dependencies of
  `@podverse/v4v-btc-ln`. The mobile app imports `@getalby/sdk/nwc` only. No native module and
  no camera library. The dependency scan is unchanged.
