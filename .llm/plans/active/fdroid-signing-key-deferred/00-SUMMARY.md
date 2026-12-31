# Free-software signing key — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

## What it is

A Podverse-held signing key for free-software APKs we publish ourselves: its creation, where the
keystore lives and how it is backed up, the GitHub Actions secret names that receive it, the
certificate fingerprint, and the Android developer verification registration that goes with it.

## The finding that shapes it

The operator was unsure whether they still have the v4 F-Droid signing key. They never had one to
lose. Every v4 F-Droid build of `com.podverse.fdroid` (4.16.3 is 105001–105004) is built and
signed by F-Droid, with a key F-Droid generated for this app and holds. The fdroiddata metadata has
no `AllowedAPKSigningKeys` and no `Binaries` field.

NextGen replaces the v4 F-Droid app in place by letting F-Droid keep building and signing it
(`docs/proposals/v4-to-v5-migration/14-fdroid.md`, signing path 1). So the F-Droid migration
needs no Podverse key at all.

A Podverse key is needed only for:

- The APK attached to GitHub Releases and used by Obtainium (`foss-apk-release-deferred`, #295)
- IzzyOnDroid, which takes the developer's signed APK (`izzyondroid-deferred`)
- Accrescent, which takes a developer-signed APK set (`accrescent-deferred`)
- F-Droid publishing both its signature and ours for each version (signing path 3), which also
  needs a reproducible build

## OpenBao completion gate

This plan has a credential step: the free-software signing keystore and passwords delivered to
CI. It is not complete until OpenBao is live, available, and functional and the signing
key/password path loads through OpenBao with short-lived access. GitHub Actions secrets and
operator-local files are transition/fallback only; a mock, sealed, local-only, or deferred
OpenBao does not satisfy completion. Never commit or print keystore or password values.

## Pre-public setup (2026-12-24 override)

The operator may build and publish test-only APKs now for CI setup and decision-making, before
stable iOS and Google Play beta exist. Anything published now is not for public testers and will
be removed later. This does not change release-key custody: if test builds use a test/debug key,
that key is never a public release artifact; whether to generate the release key now or wait is
an open operator decision in `foss-apk-release-deferred`.

## Why it waits

- Public distribution waits for a stable iOS and Google Play beta. Pre-public CI/test-only APK
  work may start now under the 2026-12-24 override.
- The local free-software build from #502 does not need it (see `apps/mobile/fdroid/README.md`).
- Generating the release key early creates custody work with nothing public to sign. Rotating it
  after a public release would force every user of those channels to uninstall, so it should be
  created once, right before the first public lane publishes.

## What has to be true before it starts

- For pre-public CI/test work: signing uses the settled dedicated test keystore and separate
  test secret names in `foss-apk-release-deferred`; no public release-key custody is needed.
  The test keystore is created outside git and removed before public release.
- For public release/F-Droid: the gate is open (a stable iOS and Google Play beta exists under
  the v4 store ids); the operator has chosen at least one public lane that ships our own APK
  (GitHub Releases, IzzyOnDroid, or Accrescent), or to pursue signing path 3 on F-Droid; the
  application-id question is settled (see below); and the operator-only steps in the handoff
  below are done.

## Settled decisions (2026-12-23)

- **Id of our own APK.** Keep `com.podverse.fdroid` for our self-signed APKs. Accept that our APK
  cannot update, or be updated by, the F-Droid-signed build; document in each channel's text that
  a phone stays on whichever source it installed first. Do not pursue signing path 3 now and do
  not use a new id; path 3 remains a later option if reproducible builds are tackled.
- **Custody.** The operator holds the primary keystore and passwords plus a separate offline
  encrypted backup. Never in git. Put copies in OpenBao KV for CI delivery with short-lived
  access (GitHub Actions secrets are transition/fallback only). Verify a test restore before the
  first release.
- **Secret names.** `FOSS_ANDROID_KEYSTORE_BASE64`, `FOSS_ANDROID_KEYSTORE_PASSWORD`, and
  `FOSS_ANDROID_KEY_PASSWORD` are the secrets; `FOSS_ANDROID_KEY_ALIAS` is a non-secret variable.
  Mirror the field names in OpenBao KV. Document names only, never values.
- **Signature scheme.** Sign with apksigner schemes v2 + v3 (no v1). Covers minSdk 24 and meets
  F-Droid's scanner and Accrescent's minimum.
- **Developer verification.** Register `com.podverse.fdroid` in the Play Console following
  https://gitlab.com/fdroid/admin/-/work_items/665, and add our self-signed certificate as an
  additional key. Do this before offering the APK to the public; do not commit registration
  property files.
- **Fingerprint.** After creating the key, compute the SHA-256 certificate fingerprint locally
  and record only the public fingerprint. Use it for the developer-verification additional key;
  add `AllowedAPKSigningKeys` only if signing path 3 or a binary repository is chosen later.
- **Pre-public test builds (2026-12-24).** Anything published now is for CI setup and
  decision-making only, is not for public testers, and will be removed later. It does not
  require public developer-verification registration or F-Droid publication. Pre-public CI
  uses a dedicated test keystore under separate test secret names (see
  `foss-apk-release-deferred`); the release key is not created for test builds.

## Handoff

- **Done:** Decisions settled 2026-12-23; planning notes updated; 2026-12-24 pre-public test-only
  setup override recorded; pre-public signing settled as a dedicated test keystore separate
  from the release key. Pre-public CI slice implemented in PR #1062; dedicated test
  keystore created outside git and test secrets/variables set. First pre-public workflow
  succeeded 2026-12-25 on release `5.6.0-staging.44`; operator installed the APK on an Android
  device and smoke tests passed. 2026-12-26 internal testing ended and the pre-public cleanup
  completed and was verified (test secrets, test key alias, test URL variables, local test
  keystore, and `foss-internal` prerelease with tag removed; no release carries the test APK).
- **Next agent work:** None in this key plan until a public lane exists; release key creation
  waits for a public lane. Pre-public cleanup uses the checklist in `foss-apk-release-deferred`;
  only the workflow/README/rule item remains, deferred until the public FOSS build flow exists.
  Operator paused this plan set on 2026-12-31 and marked it **operator-request-only**: start it
  only on an explicit operator request. ABC Agent Manager must keep PR #1036 under Waiting and
  mention that it is still waiting.
- **Operator decisions:** none now; decide later when public FOSS build configuration is ready
  for the release key/public lane and the operator requests resuming.
- **Operator actions:** Complete the deferred pre-public cleanup item in
  `foss-apk-release-deferred` once the public FOSS build flow exists (remove or repurpose the
  internal test workflow and update the README/rule). The other cleanup items are done
  (2026-12-26). For public/F-Droid release, retain the prior steps: generate the release
  keystore and passwords; keep the primary and offline encrypted backup outside git; populate
  OpenBao KV (and transitional `FOSS_ANDROID_KEYSTORE_BASE64`,
  `FOSS_ANDROID_KEYSTORE_PASSWORD`, and `FOSS_ANDROID_KEY_PASSWORD` GitHub Actions secrets if
  needed) with `FOSS_ANDROID_KEY_ALIAS` as a non-secret variable; verify a test restore;
  compute and document the public SHA-256 fingerprint; complete the Play Console
  developer-verification registration per fdroid/admin 665 adding our certificate; and make
  OpenBao live, available, and functional and verify the signing secret path loads through
  OpenBao with short-lived access.
- **Open questions and blockers:** Operator paused this plan set on 2026-12-31 before
  prerequisite status answers and marked PR #1036 **operator-request-only**; start only on an
  explicit operator request, and ABC Agent Manager must keep it under Waiting and mention that
  it is still waiting. No prerequisite was confirmed met and no work started. Public start gate
  (stable iOS and Google Play beta exists; lane chosen); release signing key does not exist yet;
  OpenBao is not verified live/available/functional through the signing path; plan-only draft
  PR #1036 stays draft and is never merged.

## Sources

- `.llm/plans/active/alt-distribution/fdroid-release-tracks/00-BRIEF.md` § Signing key and
  § Android developer verification
- `docs/proposals/v4-to-v5-migration/14-fdroid.md` § Signing paths F-Droid offers
- F-Droid [App Developer FAQ](https://f-droid.org/docs/FAQ_-_App_Developers/) § What about
  signing, and [Reproducible Builds](https://f-droid.org/docs/Reproducible_Builds/)
- `docs/proposals/mobile/_master-plan_/phase-1/details/574-foss-signing-policy.md`
