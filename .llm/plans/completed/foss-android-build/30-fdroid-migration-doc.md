**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 30 — F-Droid migration explanation

Replace the F-Droid placeholder with the explanation of how NextGen replaces the v4 F-Droid app,
and bring the four migration docs that point at it into line. Documentation only. No product code.

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R2, R3, R4, R5, R8, R13, R14, R16, R17, R18, R19, R20, R29, R30, R31, R37

R14, R19, R29, and R30 are also covered by the deferred folders the planning step wrote
(`fdroid-signing-key-deferred`, `fdroid-in-place-update-test-deferred`,
`foss-apk-release-deferred`, and the rest named in `00-SUMMARY.md`). This plan's doc names each
folder and why it waits. R37 is the API host in that doc. The unstable build uses
`api-beta.podverse.fm`. The build F-Droid recommends uses `api-prod.podverse.fm` during grace,
then `api.podverse.fm` after public v4 requests are blocked.

## Runs after

none

## Files

docs/proposals/v4-to-v5-migration/14-fdroid.md
docs/proposals/v4-to-v5-migration/_OVERVIEW.md
docs/proposals/v4-to-v5-migration/03-store-identity-and-signing.md
docs/proposals/v4-to-v5-migration/13-forced-migration-and-v4-shutdown.md

## Tests

None. Documentation only. The operator's `npm run lint` covers Prettier on `docs/`.

## Release scratchpad

none

## Facts this plan rests on

Checked by the planning step on 1 December 2026. Do not re-research them; transcribe.

- [fdroiddata metadata](https://gitlab.com/fdroid/fdroiddata/-/blob/master/metadata/com.podverse.fdroid.yml):
  `License: AGPL-3.0-or-later`, `SourceCode` and `Repo` are `podverse/podverse-fdroid`,
  `UpdateCheckMode: Tags ^[0-9.]+$`, `AutoUpdateMode: Version`,
  `VercodeOperation` `%c * 1000 + 1` through `+ 4`, `CurrentVersion: 4.16.3`,
  `CurrentVersionCode: 105004`. No `AllowedAPKSigningKeys`, no `Binaries`.
- 4.16.3 is four builds, one per ABI: 105001 armeabi-v7a, 105002 x86, 105003 arm64-v8a,
  105004 x86_64, all from commit `a6e1d423d3601386dd9e238073b4dd6e7a17f7d3`.
- [Listing](https://f-droid.org/packages/com.podverse.fdroid/): every version "is built and signed
  by F-Droid". F-Droid's App Developer FAQ: F-Droid generates one key per app and signs every build
  with it; Android updates in place only when the signature matches.
- File history: the F-Droid checkupdates bot added 4.16.1, 4.16.2, and 4.16.3 (April–May 2024).
  Later commits are F-Droid packager formatting and a category. No Podverse merge request since.
- `podverse/podverse-fdroid`: "Clone of the podverse-rn repo, with changes made for F-Droid
  compatibility". Default branch `develop`, last push July 2024. `develop`'s
  `android/app/build.gradle` has `versionName "4.16.4"` and `versionCode 1720473227`. Tags
  `4.16.4-qa.1` and `4.16.4-beta.1` do not match the bot's pattern, so 4.16.4 never built. Listing
  text is in `fastlane/metadata/android/en-US/`.
- v4 mobile (`podverse-rn`): `checkIfFDroidAppVersion()` reads `RELEASE_TYPE === 'F-Droid'`.
  `UpdateRequiredOverlay.tsx` opens `https://f-droid.org/en/packages/com.podverse.fdroid/` on
  that build.
- Reproducible Builds doc: three publishing modes: F-Droid-signed; developer-signed only
  (`Binaries` plus `AllowedAPKSigningKeys`, F-Droid never publishes its own signature); both
  (developer signatures copied into fdroiddata, F-Droid ships both).
- Build Metadata Reference: a build above `CurrentVersionCode` is published but not recommended
  ("unstable versions"). Quick Start: publication is roughly 24–48 hours after an fdroiddata merge.
- Doc 08's storage spike: an update signed with a different key fails with
  `INSTALL_FAILED_UPDATE_INCOMPATIBLE`.

## Edit 1 — rewrite `14-fdroid.md`

Replace the whole file with the content below. Keep the wording. Keep prose lines at or under 100
characters. Use lists, not tables, so Prettier has nothing to re-align. Links to `.llm/` folders
are deliberately written as folder names in backticks, not links, because those folders move when
they are finished.

````markdown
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
- **Deploy checklist** (`abcdeploysteps-foss-deferred`). Needs the workflows above to exist.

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
````

## Edit 2 — `_OVERVIEW.md`

The decisions-log table pads column 1 to 72 characters and column 2 to 21. Keep every new cell
within those widths and pad it with spaces so the pipes stay aligned; otherwise Prettier
re-aligns the whole table.

1. Change the status of the row `F-Droid is a placeholder until later` from `Decided` to
   `Superseded 2026-12-01` (exactly 21 characters).
1. Insert these rows directly below it, in this order:

   | Decision | Status |
   | --- | --- |
   | `NextGen F-Droid updates `com.podverse.fdroid` in place` | `Decided 2026-12-01` |
   | `F-Droid keeps building and signing; no Podverse key for that listing` | `Decided 2026-12-01` |
   | `F-Droid ships only after a stable iOS and Google Play beta` | `Decided 2026-12-01` |
   | `F-Droid beta is one unstable build; recommended stays on v4` | `Decided 2026-12-01` |
   | `v4 minimum-version raise waits for F-Droid to recommend NextGen` | `Decided 2026-12-01` |

   (The outer backticks above only delimit the cell text. The first row's cell text contains
   the inline code `` `com.podverse.fdroid` ``.)
1. In `## Step summaries`, change row 14's summary from `F-Droid placeholder` to
   `F-Droid in-place update, signing, and beta`, padded to the column.
1. In `### Cannot (or cannot without trade-offs)`, replace the last bullet
   `Treat F-Droid like Play. F-Droid builds and signs from source; plan later.` with
   `Treat F-Droid like Play. F-Droid builds and signs from source with its own key; see [14](14-fdroid.md).`
   Wrap it at 80 characters like the bullets around it.

## Edit 3 — `03-store-identity-and-signing.md`

1. In the `### v4 production identities` table, change the F-Droid row's Id cell from
   ``com.podverse.fdroid` (separate; see [14](14-fdroid.md))`` to
   ``com.podverse.fdroid`. F-Droid builds and signs it with its own key; see [14](14-fdroid.md)``.
   Keep the column padding.
1. In `### What "same app" requires`, add one bullet after the Version bullet:

   ```markdown
   - **F-Droid:** same `com.podverse.fdroid`, a version code above 105004, and
     F-Droid's own signature, so F-Droid keeps building and signing NextGen
     ([14](14-fdroid.md)).
   ```

## Edit 4 — `13-forced-migration-and-v4-shutdown.md`

1. In `### End-of-grace sequence` step 4, append this sentence at the end of the step:
   `For F-Droid, wait until the F-Droid listing recommends the NextGen build ([14](14-fdroid.md)).`
1. In `## Honest limits and risks`, after the bullet that ends
   `**Require 100% store rollout (or equivalent) before min-version enforcement.**`, add:

   ```markdown
   - F-Droid's equivalent of full rollout is the listing recommending NextGen
     (`CurrentVersionCode` on the NextGen build). Until then the v4 overlay
     sends F-Droid users to a listing that still recommends v4.
   ```
1. In `### NextGen minimum version`, replace the sentence
   `F-Droid stays out of this check until [14](14-fdroid.md).` with:
   `On the F-Droid build the button opens the F-Droid listing for com.podverse.fdroid and never downloads an APK ([14](14-fdroid.md)).`
   Format `com.podverse.fdroid` as inline code and wrap at 80 characters like the surrounding text.

## What stays true

- No edit to `podverse-fdroid`, `fdroid/fdroiddata`, or any v4 checkout.
- No change to `com.podverse.app.next` anywhere.
- The docs name no person, no email, and no key material.
- Leave the edits in the working tree; the operator commits.
