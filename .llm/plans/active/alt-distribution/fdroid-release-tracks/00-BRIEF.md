# Tracks, application id, and signing

Briefing only. Parent: [../00-INDEX.md](../00-INDEX.md).

## Purpose

Map Play's internal, beta, and production ideas onto what F-Droid and a direct APK can actually
do. Fix the application id and the signing key before the first public install, because Android
will not move an existing install onto a new id or a new key without an uninstall.

## Decision

### There is no internal track

F-Droid does not have Play's internal-testing track. We will not invent a private F-Droid
repository for alpha testers. Alpha testers who want this build install the GitHub prerelease
APK, or add that release in Obtainium with prereleases included.

### There is no beta track to keep in sync

F-Droid can mark a build unstable: `CurrentVersionCode` stays on the stable version, and a
higher version code is installable only when the user turns on unstable updates. That is a
manual metadata feature. It is a poor mirror of Play's open testing, and a staging tag every
alpha would push the stable build into their archive (the default archive policy keeps a
handful of versions).

So:

| Play, today and later | Free-software Android |
| --- | --- |
| Internal testing (what alpha's EAS `beta` profile uploads now) | Local installs on our own phones. No GitHub prerelease until `foss-apk-release-deferred` starts. |
| A future Play open-testing or closed beta | One unstable F-Droid build of `com.podverse.fdroid`, with `CurrentVersionCode` held on v4 (parent Overrides, 2026-12-01). |
| Production, when `main` ships a mobile release | F-Droid recommends the NextGen build (`CurrentVersionCode` moves). A GitHub release APK only if `foss-apk-release-deferred` ships. |

The v4-to-v5 beta is the one exception to "no beta on F-Droid" (parent Overrides,
2026-12-01). It is a single NextGen build of `com.podverse.fdroid` above
`CurrentVersionCode`, after a stable iOS and Google Play beta exists. Staging tags still never
reach F-Droid.

`UpdateCheckMode` for the official repo, when we get there, matches stable tags only
(`X.Y.Z` with no `-staging` suffix). Staging tags never become `CurrentVersionCode`.

Play internal rollout stays a separate operator step. Shipping the free-software APK does not
roll out the Play draft, and rolling out Play does not submit anything to F-Droid.

### Application id

| Build | Id | When |
| --- | --- | --- |
| Play alpha, and the future Play production app until cutover | `com.podverse.app.next` | Unchanged. `.cursor/rules/mobile-next-store-identity.mdc` |
| Free-software build | `com.podverse.fdroid` | From the first build. Local installs only until shipping opens. A locally signed build cannot update an F-Droid-signed install. |
| v4 F-Droid, already in the wild | `com.podverse.fdroid`, 105001–105004, signed by F-Droid | NextGen updates it in place with a higher version code and F-Droid's signature. |
| F-Droid production | `com.podverse.fdroid`, version code above 105004 | `CurrentVersionCode` moves to NextGen in the Play and App Store production window. |

Settled on 2026-12-01 (parent Overrides). F-Droid keeps building and signing
`com.podverse.fdroid`, so v4 installs update in place. Publishing only our signed APK on F-Droid
is rejected, because every v4 F-Droid user would reinstall. F-Droid can later publish both its
signature and ours for each version; that waits for a reproducible build and our own key
(`fdroid-signing-key-deferred`). The explanation is
`docs/proposals/v4-to-v5-migration/14-fdroid.md`.

### Signing key

- One key for every free-software APK we sign ourselves (GitHub, IzzyOnDroid, Accrescent). The
  F-Droid listing is signed by F-Droid. Operator-held. Not the Play upload key.
  Not in git. Matches `.cursor` signing notes in the master-plan detail `574` in spirit: a
  separate key, secrets stay with the operator.
- Generate it before the first APK that leaves the machine. Rotating it later means every
  user uninstalls.
- Sign with apksigner, signature scheme v2 or v3, so F-Droid's disabled-algorithm scanner
  stays quiet and Accrescent's rules are already met if we go there later.
- Reproducible builds: F-Droid rebuilds from the tag and, on a match, publishes **our** signed
  APK. That is "publishing with the upstream signature" in their
  [reproducible builds](https://f-droid.org/docs/Reproducible_Builds/) doc. It is the only way
  one install can move between GitHub and F-Droid without an uninstall.
- If reproducibility fails, F-Droid can still list a build they sign. We would then be
  maintaining two signatures. Do not start that way. Fix the recipe, or ship only the GitHub
  APK until the rebuild matches.
- Held in `fdroid-signing-key-deferred`. No APK leaves our machines before it exists.

### Android developer verification

Google is requiring verified developers for installs on certified devices. As of the pages
read on 18 November 2026:

- [Developer verification guide](https://developer.android.com/developer-verification/guides)
- [F-Droid open letter, 24 February 2026](https://f-droid.org/2026/02/24/open-letter-opposing-developer-verification.html)
- [fdroid/admin 665](https://gitlab.com/fdroid/admin/-/work_items/665), on registering a package
  whose key is also held by a store

The early enforcement named on the guide is Brazil, Indonesia, Singapore, and Thailand from
30 September 2026, and at first the partner stores (Play, Samsung, and several OEM stores).
Web APKs were described as still installable in that first phase. F-Droid's letter treats a
wider requirement, including stores and direct downloads, as the direction for 2027.
Re-read on 2026-12-01: the guide (updated 2026-11-30) names certified devices worldwide in
2027, and ADB installs are unchanged.

This applies to every install path on certified devices, including GitHub Release/Obtainium
direct APKs and browser downloads, not only a Play listing; no free-software channel bypasses
it. ADB installs remain unchanged. We are already Play developers, so the account exists.
Before the free-software APK is offered to the public, register `com.podverse.fdroid` in that
console. F-Droid holds that package's signing key, so the registration follows
fdroid/admin 665. Add our own certificate as an additional key only if we publish our own APK
under that id. The registration properties file Google asks apps to embed is added by the
operator at build time. Do not commit it until we know it is not a credential. The public-repo
rule wins over a convenient default.

Re-read the verification guide in the listing plan. The dates moved during 2026.

## OpenBao completion gate

The signing secret path is a credential step where OpenBao is useful. This plan is not complete
until OpenBao is live, available, and functional and the free-software signing secrets load
through OpenBao with short-lived access. GitHub Actions secrets and operator-local files are
transition/fallback only; a mock, sealed, local-only, or deferred OpenBao does not satisfy
completion. Never commit or print secret values; document names only.

## Pre-public setup (2026-12-24 override)

Pre-public test-only APK CI builds may start before the stable iOS and Google Play beta exists.
They are `internal` builds (alpha API/data/config) and do not reach F-Droid, are not a public
listing, and will be removed later; this does not satisfy the F-Droid start gate or
developer-verification registration. The app id stays `com.podverse.fdroid`; test installs must
not be expected to update over F-Droid builds. Future public FOSS builds use the `public`
target matching beta/production; beta and production differ only in promotion/distribution.

## Later detailed-plan steps

Split across `foss-android-build` (the id and the release build type) and
`foss-listing-deferred` (the key ceremony, the verification registration, the
reproducible-build recipe):

1. Set the free-software `applicationId` to `com.podverse.fdroid` only on that build. Leave
   `app.config.ts`'s Play package on `com.podverse.app.next`.
2. Document the key ceremony for the operator: where the keystore lives, which GitHub Actions
   secret names receive it, and the confirmation that it differs from Play. No secret values
   in the doc.
3. Pin JDK, SDK, NDK, Gradle, and Node in the recipe so a second machine can match the APK.
4. Add `AllowedAPKSigningKeys` to the future metadata notes, using the certificate fingerprint
   the operator computes locally. Do not paste a private key.
5. Do not edit `fdroid/fdroiddata` or `podverse/podverse-fdroid` from `foss-android-build`.

## Operator overrides

- Taken on 2026-12-01 for the free-software build (parent Overrides): it uses
  `com.podverse.fdroid`, installed locally only. No build reaches v4 F-Droid users before the
  F-Droid beta.
- A second application id for "beta" is an override. One id plus GitHub prereleases is the
  simpler tester story.

## Out of scope

The Play internal rollout command, TestFlight, and the v4-to-v5 data migration. The migration
doc stays the owner of the production id change.
