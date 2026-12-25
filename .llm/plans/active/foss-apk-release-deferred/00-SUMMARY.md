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

- For pre-public CI/test work: the operator settles the storage/channel and signing method below.
  The recipe builds on a clean machine, and the drift scan's open blockers are either fixed or
  accepted as test-only (never accepted for public/F-Droid release).
- For public release/F-Droid: the stable iOS and Google Play beta gate is open; the recipe in
  `apps/mobile/fdroid/README.md` builds cleanly and the scan in `apps/mobile/fdroid/DRIFT.md` has
  no open blocker; our signing key exists and its secret names are documented; the
  application-id question is settled; and the operator-only steps in the handoff below are done.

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

## Handoff

- **Done:** Decisions settled 2026-12-23; planning notes updated. 2026-12-24 pre-public
  CI/test-only APK setup override recorded.
- **Next agent work:** Implement the pre-public APK CI/test distribution slice once the
  operator settles storage/channel and signing below; stop before public release, F-Droid, or
  any store submission.
- **Operator decisions:**
  - **Pre-public storage/channel.** GitHub prerelease asset (Recommended; exercises the release
    asset path and Obtainium), workflow artifact only, or another operator-owned storage target.
  - **Pre-public signing.** Test/debug key now (Recommended; avoids creating the release key
    early), or generate the release key now and route it through OpenBao/GitHub Actions.
- **Operator actions:** For the pre-public slice, provide the chosen storage location and
  confirm the signing method; do not announce or offer the test APK publicly. Public release
  still requires the stable iOS and Google Play beta gate, a clean recipe/drift scan, the
  release keystore and OpenBao KV verification, wall-time measurement, and post-release device
  verification.
- **Open questions and blockers:** Public start gate (stable iOS and Google Play beta exists)
  remains closed; pre-public decisions above pending; OpenBao is not verified live/available/
  functional; signing key does not exist yet; recipe/scan blockers remain public-release
  blockers; plan-only draft PR #1036 stays draft and is never merged.

## Sources

- `.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md`
- `.llm/plans/active/alt-distribution/00-INDEX.md` § Overrides (2026-12-01)
- `.cursor/rules/mobile-store-builds-on-demand.mdc`
- `.github/workflows/publish-staging.yml` (job `github-prerelease-create`),
  `.github/workflows/publish-main.yml` (job `create-release`)
- Obtainium GitHub source: https://wiki.obtainium.imranr.dev/sources/
