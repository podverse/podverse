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
- The application-id question below is answered.

## Questions to settle first

- **Same id or not.** A GitHub APK under `com.podverse.fdroid` signed with our key cannot update
  an F-Droid install, and F-Droid cannot update it. Options: accept that and tell Obtainium users
  to pick one source; pursue F-Droid publishing both signatures (needs a reproducible build); or
  use another id for the GitHub APK, which carries over no v4 data.
- **Staging prereleases or main only.** The brief pairs the APK with every staging prerelease. With
  F-Droid as the beta channel, decide whether testers get prerelease APKs at all.
- **Build minutes.** Measure the recipe's wall time on GitHub Actions before turning the staging
  job on for every alpha. `workflow_dispatch` stays available either way.
- **Asset name.** Keep `podverse-foss-arm64-v8a.apk` unless the id answer changes what "foss"
  means to a reader.

## Sources

- `.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md`
- `.llm/plans/active/alt-distribution/00-INDEX.md` § Overrides (2026-12-01)
- `.cursor/rules/mobile-store-builds-on-demand.mdc`
- `.github/workflows/publish-staging.yml` (job `github-prerelease-create`),
  `.github/workflows/publish-main.yml` (job `create-release`)
- Obtainium GitHub source: https://wiki.obtainium.imranr.dev/sources/
