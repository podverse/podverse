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

## OpenBao completion gate

This plan has a credential step: the free-software signing keystore and passwords delivered to
CI for the release APK. It is not complete until OpenBao is live, available, and functional and
the signing secret path loads through OpenBao with short-lived access. GitHub Actions secrets
and operator-local files are transition/fallback only; a mock, sealed, local-only, or deferred
OpenBao does not satisfy completion. Never commit or print secret values.

## Why it waits

- Nothing ships to anyone before a stable iOS and Google Play beta exists.
- It needs our own signing key (`fdroid-signing-key-deferred`). The local build from #502 is not
  signed for release.
- The brief assumed the GitHub APK and the F-Droid APK are one file signed by us. That changed on
  2026-12-01: the F-Droid listing stays signed by F-Droid so v4 installs update in place
  (`docs/proposals/v4-to-v5-migration/14-fdroid.md`). How a GitHub APK relates to that build is
  open.

## What has to be true before it starts

- The gate is open.
- The recipe in `apps/mobile/fdroid/README.md` builds on a clean machine, and the scan in
  `apps/mobile/fdroid/DRIFT.md` has no open blocker.
- Our signing key exists and its secret names are documented.
- The application-id question is settled (see below).
- The operator-only steps in the handoff below are done.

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

- **Done:** Decisions settled 2026-12-23; planning notes updated.
- **Next agent work:** None while deferred. Start only after the gate is open, the operator
  chooses the GitHub lane, and the operator-only steps below are done.
- **Operator decisions:** none.
- **Operator actions:** Meet the start gate (a stable iOS and Google Play beta exists) and choose
  the lane; make OpenBao live, available, and functional; generate the release keystore and
  populate OpenBao KV (and transitional `FOSS_ANDROID_*` GitHub Actions secrets if needed) with
  a verified backup; verify the recipe builds on a clean machine and the drift scan has no open
  blocker; measure the recipe's GitHub Actions wall time and decide whether to enable staging for
  every alpha; after implementation, verify a staging prerelease contains the asset, install it
  on a device without Play Services, and confirm a second staging run does not start EAS.
- **Open questions and blockers:** Start gate (stable iOS and Google Play beta exists; lane
  chosen); signing key does not exist yet; OpenBao is not verified live/available/functional;
  recipe/scan start prerequisites; plan-only draft PR #1036 stays draft and is never merged.

## Sources

- `.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md`
- `.llm/plans/active/alt-distribution/00-INDEX.md` § Overrides (2026-12-01)
- `.cursor/rules/mobile-store-builds-on-demand.mdc`
- `.github/workflows/publish-staging.yml` (job `github-prerelease-create`),
  `.github/workflows/publish-main.yml` (job `create-release`)
- Obtainium GitHub source: https://wiki.obtainium.imranr.dev/sources/
