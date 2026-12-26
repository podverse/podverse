# Direct APK on GitHub Releases

Briefing only. Parent: [../00-INDEX.md](../00-INDEX.md).

Held on 2026-12-01 in `.llm/plans/active/foss-apk-release-deferred/` (#295). Public distribution
does not start before a stable iOS and Google Play beta exists and our signing key exists. A
2026-12-24 override allows pre-public test-only APK CI/distribution now; see below. Open of a
public APK: an APK under `com.podverse.fdroid` signed with our key cannot update, or be updated
by, the F-Droid-signed build (parent Overrides).

## Purpose

Publish a downloadable free-software APK from the pipeline we already run, so a listener can
install Podverse without F-Droid and without Play. Obtainium users get the same file.

## Decision

Attach one signed release APK to the GitHub Release the publish workflows already create.

### Pre-public setup (2026-12-24 override)

Before the stable iOS and Google Play beta gate opens, the operator may implement the APK CI job
and publish test-only APKs to the chosen test-only storage for CI setup and decision-making.
Anything published now is not for public testers and will be removed later. Keep the public
release job, F-Droid publication, store submissions, and developer-verification registration
closed until the public gate opens. Pre-public work still exercises the recipe, asset name,
Obtainium/test install, and build-time measurement so later F-Droid work inherits them.

The 2026-12-25 build-target split applies: pre-public test APKs are `internal` builds (alpha
API/config) and do not represent the `public` configuration that beta/production use. A future
public FOSS APK uses the `public` target; beta and production are both public and differ only
in promotion/distribution. The 2026-12-25 manual workflow decision replaces the staging
automatic attachment: `.github/workflows/publish-foss-apk.yml` runs on `workflow_dispatch` only,
defaulting to the dedicated `foss-internal` prerelease plus a workflow artifact.

| Pipeline | Workflow today | Release it already creates | APK |
| --- | --- | --- | --- |
| Staging / alpha | `.github/workflows/publish-staging.yml` | Job `github-prerelease-create`, prerelease, tag `X.Y.Z-staging.N` | Yes, once the flavor build is clean. This is the tester build. |
| Main / production | `.github/workflows/publish-main.yml` | Job `create-release`, tag `X.Y.Z`, not a prerelease | Same job shape, **switched off** until the first production mobile release. The hook is added now so the production pipeline is not a blank page later. |

The APK job:

- Runs **after** the release exists (`needs` the release job). Server image jobs do not `needs`
  the APK job. A failed APK build still leaves images and the release in place.
- Builds with the free-software recipe from the flavor brief. Not `eas build`. Not `eas submit`.
- Uploads even when the release job took the "already exists" path, so a re-run can attach a
  missing asset.
- Uses a stable asset name: `podverse-foss-arm64-v8a.apk`. One ABI is enough for Obtainium's
  filename filter and gives IzzyOnDroid a smaller file to judge. A universal APK is a later
  option if arm64-only draws a real complaint. The name does not include the version. The
  release tag is the version.
- Signs with the free-software key from GitHub Actions secrets. The recipe without secrets
  still builds an unsigned APK for the scan. Only the publish job signs.

`.cursor/rules/mobile-store-builds-on-demand.mdc` says a push to `staging` or `main` must not
start an EAS build or store submit, and must not `needs:` a mobile store job from the image
publish. This APK is neither. The implementation amends that rule in the same change, in plain
language: a source-built free-software APK may attach to the GitHub Release; EAS stays
on-demand; image publish does not wait on the APK.

A repository variable gates the job. It stays off until the operator has run the flavor
verification once and has stored the keystore secret. After that, staging turns it on, so
alpha and the prerelease stay paired. Main's variable stays off.

## Obtainium

[Obtainium's GitHub source](https://wiki.obtainium.imranr.dev/sources/) reads GitHub Releases
and installs `.apk` assets. It can ignore prereleases. That is the tester-versus-stable switch:

- Testers turn prereleases on and follow `podverse-foss-arm64-v8a.apk`.
- Everyone else leaves prereleases off and, once main publishes, follows the stable release
  of the same filename.

Do not also upload the source zip as the thing we tell people to install. Obtainium can see
those archives. The asset filter we document is the APK name.

Document, in the listing plan, the exact repository URL and the filter regular expression.
Do not run a separate Obtainium release.

A floating URL such as `https://example.com/app-latest.apk` is a deprecated IzzyOnDroid source
and a bad Obtainium source. The GitHub Release asset is the address.

## What the release notes should say

The existing release body is `release-notes/<X.Y.Z>.md`, shared with the server release. The
APK job does not rewrite that file. The listing plan adds a short free-software section the
operator can keep in the mobile release notes: UnifiedPush instead of FCM, membership on the
website, and the install file name. No claim that the file is on F-Droid until it is.

## Android developer verification

Google's developer verification applies to installs on certified devices worldwide in 2027 and
covers direct APK installs through Obtainium and browsers, not only Play. ADB installs remain
unchanged. Before offering the public GitHub APK, register `com.podverse.fdroid` in Play Console
per fdroid/admin 665 and add our self-signed certificate as an additional key; the operator adds
any registration properties file at build time and never commits it. Re-read the verification
guide before the public step because the dates and rules have moved. Pre-public test APKs do not
require registration and are not public.

## Play policy

A GitHub Release of an APK is an allowed distribution channel. See the policy brief. The Play
app does not link to this file from inside a purchase flow.

## OpenBao completion gate

The signing keystore and password delivery is a credential step where OpenBao is useful. This
plan is not complete until OpenBao is live, available, and functional and those signing secrets
load through OpenBao with short-lived access. GitHub Actions secrets are transition/fallback
only; a mock, sealed, local-only, or deferred OpenBao does not satisfy completion. Never commit
or print secret values; document names only.

## Later detailed-plan steps (`foss-apk-release-deferred`)

1. Re-read `mobile-store-builds-on-demand` and both publish workflows so the new job matches
   their release-creation behavior, including the "release already exists" skip.
2. Add the APK job to `publish-staging.yml` with its own `contents: write` permission. Image
   jobs stay independent.
3. Add the same job to `publish-main.yml` behind the off switch.
4. Amend the store-build rule with the exception above.
5. Document the secret names the operator creates. Do not create the keystore in the plan, and
   do not print it.
6. Document the Obtainium settings: source URL, prerelease toggle, APK name filter.
7. Operator verification for the pre-public internal workflow: run the manual workflow, confirm
   artifact `podverse-foss-apk-internal` and `foss-internal` prerelease asset
   `podverse-foss-arm64-v8a.apk`, install on a device without Play Services, and confirm a
   staging publish does not start EAS or a FOSS job. Public release verification waits for the
   public gate and removes test-only storage later.

## Operator overrides

The 2026-12-25 decision is manual `workflow_dispatch` only
(`.github/workflows/publish-foss-apk.yml`); do not re-enable automatic staging attachments. The
future `public` target waits for the public gate. A broken asset can be rebuilt by manual
dispatch without a new server release.

## Out of scope

F-Droid metadata, IzzyOnDroid inclusion, and Play submit.
