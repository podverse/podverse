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

## Why it waits

- No APK leaves our machines before a stable iOS and Google Play beta exists.
- The local free-software build from #502 does not need it (see `apps/mobile/fdroid/README.md`).
- Generating a key early creates custody work with nothing to sign. Rotating it after release
  would force every user of those channels to uninstall, so it should be created once, right
  before the first lane that publishes.

## What has to be true before it starts

- The gate is open: a stable iOS and Google Play beta exists under the v4 store ids.
- The operator has chosen to start at least one lane that ships our own APK (GitHub Releases,
  IzzyOnDroid, or Accrescent), or to pursue signing path 3 on F-Droid.
- The question below about the application id of our own APK is answered.

## Questions to settle first

- **Id of our own APK.** An APK under `com.podverse.fdroid` signed with our key cannot update an
  F-Droid install, and the F-Droid build cannot update it. A phone stays on whichever it installed
  first. Options: accept that and say so in each channel's text; pursue signing path 3 so F-Droid
  also ships our signature; or give our own APK a different id (it would not carry over v4 data).
- **Custody.** Where the keystore lives, who holds the backup, and how recovery works. Never in
  git; follow **public-repo-no-secrets**.
- **Secret names.** The GitHub Actions secret names that receive the keystore and passwords.
  Document names only, never values.
- **Signature scheme.** apksigner with scheme v2 or v3 (F-Droid's `DisabledAlgorithm` scanner,
  Accrescent's minimum).
- **Developer verification.** Re-read
  https://developer.android.com/developer-verification/guides (updated 2026-11-30: certified
  devices worldwide in 2027, ADB installs unchanged). Registering `com.podverse.fdroid` while
  F-Droid holds its key follows https://gitlab.com/fdroid/admin/-/work_items/665. Decide whether
  our certificate is added to that registration.
- **Fingerprint.** Compute the SHA-256 certificate fingerprint locally for
  `AllowedAPKSigningKeys`, only if signing path 3 or a binary repository is chosen.

## Sources

- `.llm/plans/active/alt-distribution/fdroid-release-tracks/00-BRIEF.md` § Signing key and
  § Android developer verification
- `docs/proposals/v4-to-v5-migration/14-fdroid.md` § Signing paths F-Droid offers
- F-Droid [App Developer FAQ](https://f-droid.org/docs/FAQ_-_App_Developers/) § What about
  signing, and [Reproducible Builds](https://f-droid.org/docs/Reproducible_Builds/)
- `docs/proposals/mobile/_master-plan_/phase-1/details/574-foss-signing-policy.md`
