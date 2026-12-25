# F-Droid listing change — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

## What it is

Everything that changes what F-Droid publishes for `com.podverse.fdroid`:

- **The fdroiddata merge request.** An update to the existing
  `metadata/com.podverse.fdroid.yml` in `fdroid/fdroiddata`, not a new inclusion request.
  It moves `SourceCode`, `Repo`, and `IssueTracker` from `podverse/podverse-fdroid` to this
  monorepo; replaces the build recipe with one that runs the script in `apps/mobile/fdroid/`;
  replaces `UpdateCheckMode`, `UpdateCheckData`, and `VercodeOperation`, which read
  `android/app/build.gradle` (generated and gitignored in this monorepo); and holds
  `CurrentVersionCode` on 105004 during the F-Droid beta. It keeps no `Binaries` and no
  `AllowedAPKSigningKeys`, so F-Droid keeps signing.
- **Listing text in this monorepo.** Fastlane-layout text and images (short and full description,
  icon, phone screenshots, changelogs per version code). The v4 text in
  `podverse-fdroid/fastlane/metadata/android/en-US/` is the starting reference. The NextGen
  changelog asks v4 users to Export OPML before updating
  (`docs/proposals/v4-to-v5-migration/10-user-communication.md`).
- **Anti-feature audit.** Asset licenses, first-launch network calls, and the `Tracking`,
  `NonFreeNet`, and `TetheredNet` answers, in writing. Aim for no flags.
- **AI sentence.** One sentence in the full description; there is no AI anti-feature.
- **Retiring `podverse-fdroid`.** A README pointer to this monorepo, then the operator archives
  it, after `CurrentVersionCode` moves to NextGen.

## Why it waits

- Nothing ships to F-Droid before a stable iOS and Google Play beta exists. Pre-public test-only
  APK work under 2026-12-24 does not open this plan or its fdroiddata merge request.
- The merge request needs the finished recipe and a clean scan from #502.
- F-Droid publishes roughly 24 to 48 hours after a merge. A merged recipe that F-Droid builds
  becomes installable by anyone with unstable updates on, so it must not merge early.

## What has to be true before it starts

- The gate is open.
- `apps/mobile/fdroid/DRIFT.md` has no open blocker, and the policy pages were re-read within the
  week (record the date there).
- The recipe's wall time and memory fit F-Droid's builder, measured in a Debian-like container.
- Level 1 of `fdroid-in-place-update-test-deferred` has passed. Level 2 needs this draft recipe,
  so the two run together.

## Settled

- **API host.** The unstable build bakes in `api-beta.podverse.fm`. Once F-Droid recommends
  NextGen, the build bakes in `api-prod.podverse.fm`, the same host the Play and App Store
  production build uses during grace. After public requests to the v4 API are blocked,
  `api.podverse.fm` points at v5, and a build published after that block bakes in
  `api.podverse.fm`, the same host those store production builds use then
  (`docs/proposals/v4-to-v5-migration/09-beta-environment.md` and
  `11-web-api-and-url-cutover.md`).
- **Beta stage.** After the iOS and Google Play beta exists, publish one NextGen build as
  unstable while F-Droid still recommends 4.16.3. `CurrentVersionCode` stays on 105004 until
  the production step.

## Questions to settle first

- **ABIs.** Keep one build per ABI like v4 (four version codes per release) or ship fewer.
- **Version codes.** The NextGen scheme must stay above 105004 on every ABI and leave room below
  Android's ceiling. Take the scheme from `apps/mobile/fdroid/README.md`.
- **Update check.** How the bot finds NextGen versions in the monorepo (tag pattern and the file
  it reads), and how it is held during the beta.
- **Donation links.** Add only the link the operator names.

## Sources

- `docs/proposals/v4-to-v5-migration/14-fdroid.md`
- `.llm/plans/active/alt-distribution/fdroid-policy/00-BRIEF.md` (policy, flags, AI) and
  `fdroid-source-layout/00-BRIEF.md` (recipe shape, builder time limit)
- Current recipe:
  https://gitlab.com/fdroid/fdroiddata/-/blob/master/metadata/com.podverse.fdroid.yml
- F-Droid [Build Metadata Reference](https://f-droid.org/docs/Build_Metadata_Reference/),
  [Submitting Quick Start](https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/),
  [Anti-Features](https://f-droid.org/docs/Anti-Features/),
  [Inclusion Policy](https://f-droid.org/docs/Inclusion_Policy/)
