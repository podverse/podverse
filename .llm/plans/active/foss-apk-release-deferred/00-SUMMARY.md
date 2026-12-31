# GitHub Release APK and Obtainium — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

**Issue for this lane:** https://github.com/podverse/podverse/issues/295 (#295). Do not open a
second issue. Do not do this work from #502.

## What it is

A free-software APK attached to the GitHub Release the publish workflows already create, built
from source on GitHub Actions (not EAS), with a stable asset name so Obtainium can follow it. The
detailed shape is in `.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md`: a non-blocking
job after `github-prerelease-create` in `publish-staging.yml`, the same job switched off in
`publish-main.yml`, asset `podverse-foss-arm64-v8a.apk`, and an amendment to
`mobile-store-builds-on-demand`.

## Pre-public APK setup (2026-12-24 override)

The operator may start building and publishing free-software APKs now for CI setup and
decision-making, before stable iOS and Google Play beta exist. Anything published now is
test-only, is not for public testers, and will be removed later. Pre-public work exercises the
recipe on GitHub Actions, signing, asset name, Obtainium/test install on a device without Play
Services, and wall-time measurement. It does not open public distribution, F-Droid or store
submissions, Play developer-verification registration, or the OpenBao completion gate.

## Build targets and manual cuts (2026-12-25)

- Two FOSS build targets: `internal` (alpha API, database, sandbox/internal config; the current
  pre-public test APK) and `public` (public data/config matching beta and production). Beta and
  production are both `public` builds; they differ only in promotion/distribution, not data
  configuration.
- **Manual internal build workflow (2026-12-25).** FOSS APK cuts are manual `workflow_dispatch`
  only; staging publishes do not cut a FOSS APK. Pre-public target is `internal`
  (alpha API/config) in `.github/workflows/publish-foss-apk.yml`, attaching to the dedicated
  prerelease `foss-internal` by default (or an explicit `release_tag`) plus a workflow artifact.
  The future `public` target uses public config matching beta/production and waits for the
  public gate. `FOSS_ANDROID_TEST_APK_ENABLED` is retired.

## OpenBao completion gate

This plan has a credential step: the free-software signing keystore and passwords delivered to
CI for the release APK. It is not complete until OpenBao is live, available, and functional and
the signing secret path loads through OpenBao with short-lived access. GitHub Actions secrets
and operator-local files are transition/fallback only; a mock, sealed, local-only, or deferred
OpenBao does not satisfy completion. Never commit or print secret values.

## Why it waits

- Public distribution waits for a stable iOS and Google Play beta. The 2026-12-24 override allows
  pre-public CI/test-only APK work now (see above).
- Public release needs our own signing key (`fdroid-signing-key-deferred`); the local build from
  #502 is not signed for release. Pre-public test builds may use test/debug signing if the
  operator chooses, so signing does not block the CI slice.
- The brief assumed the GitHub APK and the F-Droid APK are one file signed by us. That changed on
  2026-12-01: the F-Droid listing stays signed by F-Droid so v4 installs update in place
  (`docs/proposals/v4-to-v5-migration/14-fdroid.md`). How a GitHub APK relates to that build is
  open.

## What has to be true before it starts

- For pre-public CI/test work: storage/channel and signing method are settled below; the
  repository variables and test secrets are populated outside git. The recipe builds on a clean
  machine, and the drift scan's open blockers are either fixed or accepted as test-only (never
  accepted for public/F-Droid release).
- For public release/F-Droid: the stable iOS and Google Play beta gate is open; the recipe in
  `apps/mobile/fdroid/README.md` builds cleanly and the scan in `apps/mobile/fdroid/DRIFT.md` has
  no open blocker; our signing key exists and its secret names are documented; Android developer
  verification registration for `com.podverse.fdroid` with our certificate as an additional key
  and the operator build-time registration-properties step are handled; the application-id
  question is settled; and the operator-only steps in the handoff below are done.

## Settled decisions (2026-12-23)

- **Same id.** Use `com.podverse.fdroid` for the GitHub APK too. Accept that our signed APK
  cannot update, or be updated by, the F-Droid-signed build; document in the Obtainium and
  channel text that users pick one source and stay on it. Do not pursue F-Droid publishing both
  signatures now and do not use another id.
- **Channels.** Attach the APK to staging prereleases once the flavor verification is done and
  the repository variable is enabled; add the main-release job in the same shape, switched off
  until the first production mobile release.
- **Build minutes.** Keep `workflow_dispatch` available. Measure the recipe's wall time on
  GitHub Actions once, then enable the staging APK job for every alpha only if that time is
  acceptable; record the measurement and result.
- **Asset name.** Keep `podverse-foss-arm64-v8a.apk`.
- **Secret names.** Use the names from `fdroid-signing-key-deferred`:
  `FOSS_ANDROID_KEYSTORE_BASE64`, `FOSS_ANDROID_KEYSTORE_PASSWORD`, and
  `FOSS_ANDROID_KEY_PASSWORD` as secrets, plus non-secret `FOSS_ANDROID_KEY_ALIAS`; mirror the
  field names in OpenBao KV.

- **Pre-public storage/channel (2026-12-24).** Attach the test-only stable asset
  `podverse-foss-arm64-v8a.apk` to the staging GitHub prerelease.
- **Pre-public signing (2026-12-24).** Use a dedicated test keystore, separate from the future
  release key; discard it before public release. Use separate test secrets
  `FOSS_ANDROID_TEST_KEYSTORE_BASE64`, `FOSS_ANDROID_TEST_KEYSTORE_PASSWORD`, and
  `FOSS_ANDROID_TEST_KEY_PASSWORD`, plus variable `FOSS_ANDROID_TEST_KEY_ALIAS`; never confuse
  these with the release-key names.
- **Pre-public CI config (2026-12-24).** Read public build values from repository variables
  `FOSS_ANDROID_API_BASE_URL` and `FOSS_ANDROID_WEB_BASE_URL`; gate the staging job with
  `FOSS_ANDROID_TEST_APK_ENABLED`.

## Pre-public measurement (2026-12-25)

- First successful pre-public run: Publish (staging) run `51821932435`, release
  `5.6.0-staging.44`; `publish-foss-apk` job succeeded in 12m 10s (`17:58:20Z` to `18:10:30Z`).
- Recipe wall time: 11m 40s (install 46s, prebuild 5s, gradle 625s, checks 23s).
- APK: `podverse-foss-arm64-v8a.apk`, 48.5 MB (50,870,177 bytes).
- Signature: dedicated test keystore, v2 + v3, v1 false; public signer SHA-256 in the job summary.
- Dependency scan: forbidden none; noted `com.android.installreferrer:installreferrer:2.2`;
  prebuilt Expo Maven repos 20.
- Staging enablement update (2026-12-25): the automatic staging FOSS job and
  `FOSS_ANDROID_TEST_APK_ENABLED` were retired; the manual internal workflow is the only
  pre-public APK cut.
- Operator verified on 2026-12-25: installed `podverse-foss-arm64-v8a.apk` from release
  `5.6.0-staging.44` on an Android device and smoke tests passed.
- Manual internal workflow verified on 2026-12-25: run `51854490665` on `develop` succeeded;
  recipe 11m 20s (install 46s, prebuild 3s, gradle 610s, checks 19s), APK 48.5 MB, scan forbidden
  none / noted installreferrer, artifact `podverse-foss-apk-internal` uploaded, and
  `podverse-foss-arm64-v8a.apk` attached to prerelease `foss-internal`.
- Staging synced 2026-12-25: Publish (staging) run `51858968505` succeeded with no FOSS/EAS job
  and release `5.6.0-staging.46` has no test APK asset; old test APK assets removed from
  `5.6.0-staging.44` and `.45`, and retired `FOSS_ANDROID_TEST_APK_ENABLED` deleted.

## Pre-public cleanup checklist (must do before public release)

- [x] Remove `podverse-foss-arm64-v8a.apk` test assets from staging prereleases created during
  pre-public testing (removed from `5.6.0-staging.44` and `.45` on 2026-12-25; `.46` had none).
- [x] Disable/delete the retired `FOSS_ANDROID_TEST_APK_ENABLED` variable (deleted 2026-12-25);
  remove/replace test-only variables `FOSS_ANDROID_API_BASE_URL` and
  `FOSS_ANDROID_WEB_BASE_URL` (both deleted 2026-12-26 after internal testing ended).
- [x] Delete GitHub Actions secrets `FOSS_ANDROID_TEST_KEYSTORE_BASE64`,
  `FOSS_ANDROID_TEST_KEYSTORE_PASSWORD`, and `FOSS_ANDROID_TEST_KEY_PASSWORD`, and variable
  `FOSS_ANDROID_TEST_KEY_ALIAS` (deleted 2026-12-26 after internal testing ended; verified
  absent).
- [x] Discard the local test keystore files under `~/.config/podverse/foss-android-test/`
  (`keystore.jks`, `keystore.b64`, `storepass.txt`, `keypass.txt`, `fingerprint-sha256.txt`)
  (removed 2026-12-26; verified absent).
- [x] Delete the dedicated `foss-internal` test prerelease (or any test release tags) and confirm
  no test-key-signed APK is treated as a release artifact; public release uses the release key
  and OpenBao path (deleted with tag 2026-12-26; no release carries
  `podverse-foss-arm64-v8a.apk`; verified).
- [ ] Remove or repurpose the manual internal test workflow
  `.github/workflows/publish-foss-apk.yml` once the public FOSS build flow exists, and update
  `apps/mobile/fdroid/README.md` ("Manual Internal GitHub Build (Test-Only)") and
  `.cursor/rules/mobile-store-builds-on-demand.mdc` ("Free-software APK exception") so they no
  longer document test-only secrets/variables or the test prerelease. (Deferred 2026-12-26 until
  the public FOSS build flow exists; internal testing ended and its test config is deleted.)

### Pre-public cleanup dry run (2026-12-25, read-only; no destructive actions run)

Observed on 2026-12-25:

- Present: repo secrets `FOSS_ANDROID_TEST_KEYSTORE_BASE64`,
  `FOSS_ANDROID_TEST_KEYSTORE_PASSWORD`, and `FOSS_ANDROID_TEST_KEY_PASSWORD`; repo variable
  `FOSS_ANDROID_TEST_KEY_ALIAS`; repo variables `FOSS_ANDROID_API_BASE_URL` and
  `FOSS_ANDROID_WEB_BASE_URL` (still needed for internal manual builds); local files under
  `~/.config/podverse/foss-android-test/`; prerelease `foss-internal` with asset
  `podverse-foss-arm64-v8a.apk`; workflow `.github/workflows/publish-foss-apk.yml` on `develop`
  only (absent on `main`; last run `51854490665` succeeded).
- Already clear: `FOSS_ANDROID_TEST_APK_ENABLED` is absent; no GitHub environments exist;
  releases `5.6.0-staging.44`, `.45`, and `.46` carry no test APK assets; no other release
  carries `podverse-foss-arm64-v8a.apk`.

Read-only check commands:

```bash
gh secret list --repo podverse/podverse --json name --jq '.[].name | select(startswith("FOSS_ANDROID_TEST_"))'
gh variable list --repo podverse/podverse --json name --jq '.[].name | select(startswith("FOSS_ANDROID"))'
gh api repos/podverse/podverse/environments --jq '[.environments[].name] | join(", ")'
gh release view foss-internal --repo podverse/podverse --json tagName,name,isPrerelease,targetCommitish,url,assets --jq '{tagName,name,isPrerelease,targetCommitish,url,assets:[.assets[].name]}'
gh run list --repo podverse/podverse --workflow publish-foss-apk.yml --limit 5 --json databaseId,headBranch,event,status,conclusion,createdAt
gh api "repos/podverse/podverse/contents/.github/workflows/publish-foss-apk.yml?ref=develop" --jq '.name'
for tag in 5.6.0-staging.44 5.6.0-staging.45 5.6.0-staging.46; do gh release view "$tag" --repo podverse/podverse --json tagName,assets --jq '{tagName,assets:[.assets[].name]}'; done
find "$HOME/.config/podverse/foss-android-test" -maxdepth 1 -type f -print
```

Operator-only cleanup commands — **not run; do not run until internal testing ends and the
public FOSS flow supersedes the test workflow**:

```bash
gh secret delete FOSS_ANDROID_TEST_KEYSTORE_BASE64 --repo podverse/podverse
gh secret delete FOSS_ANDROID_TEST_KEYSTORE_PASSWORD --repo podverse/podverse
gh secret delete FOSS_ANDROID_TEST_KEY_PASSWORD --repo podverse/podverse
gh variable delete FOSS_ANDROID_TEST_KEY_ALIAS --repo podverse/podverse
rm -rf "$HOME/.config/podverse/foss-android-test"
gh release delete foss-internal --repo podverse/podverse --cleanup-tag --yes
```

### Pre-public cleanup completed (2026-12-26)

After internal testing ended, the operator deleted the test secrets, test key alias, test URL
variables, local test keystore, and `foss-internal` prerelease; read-only checks confirmed:

- `FOSS_ANDROID_TEST_KEYSTORE_BASE64`, `FOSS_ANDROID_TEST_KEYSTORE_PASSWORD`,
  `FOSS_ANDROID_TEST_KEY_PASSWORD`, `FOSS_ANDROID_TEST_KEY_ALIAS`,
  `FOSS_ANDROID_API_BASE_URL`, and `FOSS_ANDROID_WEB_BASE_URL` are absent.
- `~/.config/podverse/foss-android-test/` is absent.
- Release `foss-internal` and its tag are absent; no release carries
  `podverse-foss-arm64-v8a.apk`.
- Workflow/README/rule cleanup remains deferred until the public FOSS build flow exists.

## Handoff

- **Done:** Decisions settled 2026-12-23; planning notes updated. 2026-12-24 pre-public
  CI/test-only APK setup override recorded; pre-public storage, signing, secret names, and CI
  config settled. Pre-public CI slice implemented in PR #1062; dedicated test keystore
  created outside git and GitHub Actions test secrets/variables plus public build variables
  populated. First pre-public workflow succeeded 2026-12-25 (release `5.6.0-staging.44`) with
  the measurement above; operator installed the APK on an Android device and smoke tests passed.
  2026-12-25 internal/public build-target distinction, manual-only FOSS workflow
  (`.github/workflows/publish-foss-apk.yml`, PR #1076), and pre-public cleanup checklist
  recorded. Manual internal workflow verified 2026-12-25 (run `51854490665`): artifact and
  `foss-internal` release asset both produced. Pre-public cleanup dry run recorded 2026-12-25
  (names only; no destructive actions run). 2026-12-26 internal testing ended and pre-public
  cleanup completed and verified: test secrets, test key alias, test URL variables, local test
  keystore, and the `foss-internal` prerelease with tag were removed; no release carries
  `podverse-foss-arm64-v8a.apk`.
- **Next agent work:** None while deferred; the internal manual workflow is retired by cleanup
  and its test config is removed. Workflow/README/rule removal or repurpose waits for the public
  FOSS build flow. Public/F-Droid/main-release work stays deferred until the public gate opens.
  Operator paused this plan set on 2026-12-31 and marked it **operator-request-only**: start it
  only on an explicit operator request. ABC Agent Manager must keep PR #1036 under Waiting and
  mention that it is still waiting.
- **Operator decisions:** none now; decide later when public FOSS build configuration is ready to
  enable the `public` target and the operator requests resuming.
- **Operator actions:** Complete the deferred pre-public cleanup item (remove or repurpose
  `.github/workflows/publish-foss-apk.yml` and update `apps/mobile/fdroid/README.md` and
  `.cursor/rules/mobile-store-builds-on-demand.mdc`) once the public FOSS build flow exists.
  Test secrets, test key alias, test URL variables, local test keystore, and `foss-internal`
  prerelease are removed (2026-12-26). Public release still requires the stable iOS and Google
  Play beta gate, a clean recipe/drift scan, the release keystore and OpenBao KV verification,
  wall-time measurement, and post-release device verification.
- **Open questions and blockers:** Operator paused this plan set on 2026-12-31 before
  prerequisite status answers and marked PR #1036 **operator-request-only**; start only on an
  explicit operator request, and ABC Agent Manager must keep it under Waiting and mention that
  it is still waiting. No prerequisite was confirmed met and no work started. Public start gate
  (stable iOS and Google Play beta exists) remains closed; public FOSS target/config pending and
  needed before workflow/docs cleanup; OpenBao is not verified live/available/functional through
  the signing path; release signing key does not exist yet; recipe/scan blockers remain
  public-release blockers; plan-only draft PR #1036 stays draft and is never merged.

## Sources

- `.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md`
- `.llm/plans/active/alt-distribution/00-INDEX.md` § Overrides (2026-12-01)
- `.cursor/rules/mobile-store-builds-on-demand.mdc`
- `.github/workflows/publish-staging.yml` (job `github-prerelease-create`),
  `.github/workflows/publish-main.yml` (job `create-release`)
- Obtainium GitHub source: https://wiki.obtainium.imranr.dev/sources/
