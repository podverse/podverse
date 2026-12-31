# 14 — F-Droid

## Goal

Move v4 F-Droid users onto NextGen as an in-place update of the existing F-Droid listing,
`com.podverse.fdroid`, after the iOS and Google Play beta is stable. Do the build preparation now.
Hold every step that ships a build to anyone or needs a signing key.

## Status

Draft. Needs operator review. The free-software build is described in
[apps/mobile/fdroid/README.md](/apps/mobile/fdroid/README.md). It is installed locally only.
Nothing is published to F-Droid, GitHub, or any other store.

## What we know

Checked on 2026-12-01.

- **Listing.** [com.podverse.fdroid](https://f-droid.org/packages/com.podverse.fdroid/)
  recommends 4.16.3. That version is four builds, one per ABI: 105001 (armeabi-v7a), 105002 (x86),
  105003 (arm64-v8a), and 105004 (x86_64). Each is built and signed by F-Droid.
- **Metadata.** The recipe is
  [metadata/com.podverse.fdroid.yml](https://gitlab.com/fdroid/fdroiddata/-/blob/master/metadata/com.podverse.fdroid.yml)
  in `fdroid/fdroiddata`. It builds from `podverse/podverse-fdroid`, license
  `AGPL-3.0-or-later`. Updates are automatic: the F-Droid bot builds any tag matching
  `^[0-9.]+$` and multiplies the version code by 1000, plus 1 to 4 for the ABI. The file has no
  `AllowedAPKSigningKeys` and no `Binaries` field.
- **Signing.** F-Droid generated a signing key for this app and signs every build with it.
  F-Droid holds that key. Podverse does not have it and has never needed it. Every v4 F-Droid
  install carries that signature.
- **Who maintains the metadata.** The F-Droid bot added 4.16.1 through 4.16.3 from tags in
  April and May 2024. Since then only F-Droid packagers have edited the file. A structural change
  (new source repository, new recipe) is a merge request we open on `fdroid/fdroiddata`.
- **v4 source.** [podverse-fdroid](https://github.com/podverse/podverse-fdroid) is a copy of
  `podverse-rn` with F-Droid changes. Its last push was July 2024. `develop` says 4.16.4 with
  version code 1720473227, but that version was only tagged `4.16.4-qa.1` and `4.16.4-beta.1`,
  which the bot ignores, so it was never built. The v4 listing text is in its
  `fastlane/metadata/android/en-US/` folder.
- **v4 app behavior.** The F-Droid build of v4 detects itself through `RELEASE_TYPE`. Its Update
  Required overlay opens the F-Droid listing, not Google Play.
- **NextGen source.** NextGen does not reuse `podverse-fdroid`. The NextGen F-Droid build comes
  from this monorepo. `podverse-fdroid` stays as the record of the v4 listing.

## NextGen replaces v4 in place

NextGen ships as an update to `com.podverse.fdroid`. A v4 F-Droid install updates without an
uninstall, so its app data is still there for the first-launch carryover in
[08](08-mobile-first-launch-migration.md). A new application id is not an option: it loses the
on-phone data and leaves v4 users on a listing that never updates.

Android installs an update over an existing app only when all three match:

- **Application id.** `com.podverse.fdroid`. The free-software build uses it already. Play and
  the App Store keep their own ids ([03](03-store-identity-and-signing.md)).
- **Version code.** Higher than every v4 build F-Droid shipped, so above 105004 for every ABI.
  The recipe README records the code the build uses.
- **Signing certificate.** F-Droid's key for this app. F-Droid keeps building NextGen from
  source and signing it, the same way it built v4. The metadata keeps no `Binaries` and no
  `AllowedAPKSigningKeys`.

A build signed by anyone else, including a local test build, cannot update an F-Droid install.
Android refuses it with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`.

### Signing paths F-Droid offers

F-Droid's [Reproducible Builds](https://f-droid.org/docs/Reproducible_Builds/) page allows three
ways to publish:

1. **F-Droid builds and signs.** This is how v4 ships today, and it is the path NextGen takes.
   v4 installs update in place. No Podverse key is involved. An APK we sign ourselves for GitHub
   Releases or IzzyOnDroid carries a different signature, so a phone cannot move between that
   file and the F-Droid build without an uninstall.
2. **F-Droid publishes only our signed APK.** One file serves every channel. Every v4 F-Droid
   user would have to uninstall and lose local data, so this fails the in-place requirement.
   Rejected.
3. **F-Droid publishes both.** For each version F-Droid ships its own signed APK and ours. v4
   installs keep updating, and installs from our own APK can update from F-Droid too. This
   needs a reproducible build and our own key. It is a later upgrade of path 1, not a starting
   point.

Because NextGen takes path 1, the F-Droid migration does not need a Podverse signing key. Our
own key is needed only for channels that ship an APK we sign. Planning notes:
`fdroid-signing-key-deferred`.

## Is there an F-Droid beta?

There is no tester track. F-Droid has no internal testing, no closed testing, and no tester list.

What F-Droid does have: a build whose version code is above the metadata's `CurrentVersionCode`
is published but not recommended. The F-Droid client offers it only to people who turned on
unstable updates in its settings. Everyone else stays on the recommended version.

So the F-Droid stage that matches the iOS and Google Play beta is one NextGen build of
`com.podverse.fdroid`, published as unstable after the iOS and Google Play beta
exists, while `CurrentVersionCode` stays at 105004 and F-Droid still recommends
4.16.3. People who opted into unstable updates, and our own phones that have the
real v4 F-Droid install, get NextGen in place. It replaces v4 on those phones, the
same warning the store beta carries ([09](09-beta-environment.md)). This is the
only way to test an update signed with F-Droid's real key before every F-Droid user
gets it.

Limits of that stage:

- The unstable-updates setting covers every app in the client, not one app. Anyone who turned it
  on for another app also gets NextGen.
- The bot's automatic update must not move `CurrentVersionCode` to NextGen while the beta runs.
  The metadata change sets that up.
- F-Droid publishes roughly 24 to 48 hours after a merge, and later when a build fails. A fix
  during the beta is a new tag and a new F-Droid build.
- The unstable build uses `api-beta.podverse.fm`
  ([09](09-beta-environment.md)). Once F-Droid recommends NextGen, the build
  uses `api-prod.podverse.fm`, the same host the Play and App Store
  production build uses during grace. After public requests to the v4 API
  are blocked, `api.podverse.fm` points at v5, and a build published after
  that block uses `api.podverse.fm`, the same host those store production
  builds use then ([11](11-web-api-and-url-cutover.md)).

## Sequence

1. **Now.** Prepare the free-software build of `com.podverse.fdroid`: no Firebase, a locally
   installable APK, the dependency scan, the drift file, and this explanation. Install it only on
   phones without the v4 F-Droid app, or after uninstalling it.
2. **Gate.** A stable iOS and Google Play beta under the v4 store ids exists. Nothing ships to
   F-Droid, or to anyone else, before that.
3. **Local in-place update test.** Install v4, then update it to NextGen with the same test key,
   through a local copy of an F-Droid repository. Required before the production step. Planning
   notes: `fdroid-in-place-update-test-deferred`.
4. **Metadata change.** A merge request on `fdroid/fdroiddata` points the listing at this
   monorepo, adds the NextGen recipe, and holds `CurrentVersionCode` on v4. Planning notes:
   `foss-listing-deferred`.
5. **F-Droid beta.** NextGen is published as an unstable build that uses
   `api-beta.podverse.fm`. Our own phones with the real v4 F-Droid install update through the
   F-Droid client. This runs after the iOS and Google Play beta exists, while F-Droid still
   recommends 4.16.3.
6. **Production.** `CurrentVersionCode` moves to the NextGen build, and every F-Droid user is
   offered the update. That build uses `api-prod.podverse.fm`, the same host as the Play and
   App Store production build during grace. After public requests to the v4 API are blocked,
   `api.podverse.fm` points at v5, and a build published after that block uses
   `api.podverse.fm`, the same host those store production builds use then
   ([11](11-web-api-and-url-cutover.md)). This happens in the Play and App Store production
   window ([12](12-production-launch-and-grace-period.md)), not before.
7. **Grace end.** The v4 minimum-version raise ([13](13-forced-migration-and-v4-shutdown.md))
   waits until F-Droid recommends NextGen. Raised earlier, the v4 overlay sends F-Droid users to a
   listing that still recommends v4, and they cannot update.
8. **After cutover.** The `podverse-fdroid` README points at this monorepo, and the operator
   archives that repository.

## Done now, and what waits

Done in the free-software build work ([#502](https://github.com/podverse/podverse/issues/502)):

- The free-software build recipe and application id, and a locally installable APK
- `expo-notifications` without Firebase, with local notifications still working
- The dependency scan, the source check, and the drift file
- This explanation

Waiting, each with planning notes under `.llm/plans/active/`:

- **Signing key** (`fdroid-signing-key-deferred`). No APK leaves our machines yet, and the
  F-Droid listing does not need our key. Needed before GitHub, IzzyOnDroid, or Accrescent.
- **In-place update test** (`fdroid-in-place-update-test-deferred`). Needs the finished recipe
  and a local F-Droid build setup. Required before the production step.
- **F-Droid listing change** (`foss-listing-deferred`). The fdroiddata merge request, listing
  text, anti-feature audit, and AI sentence. Waits for the stable iOS and Google Play beta.
- **GitHub Release APK and Obtainium** (`foss-apk-release-deferred`,
  [#295](https://github.com/podverse/podverse/issues/295)). Needs our key and an answer on how
  that APK relates to the F-Droid signature.
- **IzzyOnDroid** (`izzyondroid-deferred`). Needs a measured APK size. Acceptance is not assumed.
- **Accrescent** (`accrescent-deferred`). They are not taking new apps. Acceptance is not assumed.
- **Amazon and other device-maker stores** (`other-android-stores-deferred`). Not part of this
  effort. Acceptance is not assumed.
- **Operator free-software release checklist** (`operator-foss-release-checklist-deferred`).
  Needs the workflows above to exist. Alpha deploys themselves are operator-only; see
  `org-shared/docs/ALPHA-DEPLOY.md` and `org-shared/scripts/alpha-deploy/run-alpha-deploy.sh`.

## Honest limits and risks

- Do not push a tag like `4.16.4` to `podverse-fdroid`. The bot would try to build it, with a
  version code far above anything NextGen ships. Leave that repository's tags alone until the
  metadata moves to this monorepo.
- If F-Droid's builder cannot finish the monorepo recipe within its limits, path 1 fails. The
  fallback, our own F-Droid repository of an APK we sign, cannot update F-Droid-signed installs,
  so v4 users would reinstall. Write that down as an operator decision before taking it.
- v4's F-Droid build had its own notification polling and no Firebase. NextGen's remote push on
  this build is UnifiedPush. Without a UnifiedPush distributor app on the phone, remote push does
  not arrive. The listing text says so.
- On-phone carryover depends on the same id and the same signature. Doc 08's spike passed on
  Play's id with a matching debug key. The in-place update test repeats it for this id.
- As with the store listing ([10](10-user-communication.md)), the changelog for the NextGen
  version asks v4 users to Export OPML in v4 before they update, because F-Droid clients can
  update automatically.
- Android developer verification
  ([guide](https://developer.android.com/developer-verification/guides)) applies to certified
  devices worldwide in 2027. Re-read it before the production step. Registering
  `com.podverse.fdroid` while F-Droid holds its signing key follows
  [fdroid/admin 665](https://gitlab.com/fdroid/admin/-/work_items/665). ADB installs are
  unaffected, so local testing is not.
- Treating F-Droid like Play will fail. F-Droid builds from source on its own schedule.

## Open questions

- Whether NextGen keeps one F-Droid build per ABI, as v4 did, or ships fewer.
- Whether publishing both signatures (path 3) is worth the reproducible-build work once our own
  key exists.

## Policy pages re-read

2026-12-01: [Inclusion Policy](https://f-droid.org/docs/Inclusion_Policy/),
[Anti-Features](https://f-droid.org/docs/Anti-Features/),
[Build Metadata Reference](https://f-droid.org/docs/Build_Metadata_Reference/),
[Reproducible Builds](https://f-droid.org/docs/Reproducible_Builds/),
[App Developer FAQ](https://f-droid.org/docs/FAQ_-_App_Developers/),
[Submitting Quick Start](https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/), and
the generative AI policy proposal
[fdroid/admin 699](https://gitlab.com/fdroid/admin/-/work_items/699). The anti-feature list has no
AI flag. Proposal 699 is still open; it encourages disclosure and does not require it.
