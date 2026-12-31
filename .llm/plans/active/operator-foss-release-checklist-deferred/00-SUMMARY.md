# Operator free-software release checklist — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

> Superseded agent deploy-skill context (2026-12-31): the former agent deploy skills were
> removed from `org-shared`. Alpha deploys are operator-only on the host through
> `org-shared/scripts/alpha-deploy/run-alpha-deploy.sh`; see `org-shared/docs/ALPHA-DEPLOY.md`.
> Do not reintroduce an agent deploy command or checklist skill. Any future free-software or
> F-Droid release checklist belongs in the operator runbook.

## What it is

Planning an operator checklist for the free-software lanes, per
`.llm/plans/active/alt-distribution/deploy-checklist/00-BRIEF.md`:

- The operator-only alpha deploy runbook gains a free-software APK lane once the GitHub Release
  APK workflow exists and its repository variable is on.
- A separate operator F-Droid checklist covers the F-Droid beta and the F-Droid production step.
  It is not a cluster deploy and not an alias of alpha. Until the pipeline exists, that checklist
  stops with "the free-software pipeline is not in place", the way beta stops.
- One line refusing any iOS sideload, IPA, or EU marketplace step.

## Why it waits

- The workflow it would check does not exist (`foss-apk-release-deferred`).
- The F-Droid checklist's steps depend on the metadata merge request (`foss-listing-deferred`)
  and the in-place update test (`fdroid-in-place-update-test-deferred`), neither of which has
  run.
- Nothing ships to anyone before a stable iOS and Google Play beta exists.

## What has to be true before it starts

- The workflow name and asset name from `foss-apk-release-deferred`, if that lane ships.
- The F-Droid metadata shape from `foss-listing-deferred`, including how `CurrentVersionCode` is
  held for the beta and moved for production.

## What changed since the brief

The brief assumed the F-Droid listing publishes our signed GitHub APK. On 2026-12-01 that changed:
F-Droid keeps building and signing `com.podverse.fdroid` so v4 installs update in place
(`docs/proposals/v4-to-v5-migration/14-fdroid.md`). So the operator F-Droid checklist:

- Confirms the tag F-Droid will build and a version code above the one F-Droid recommends, not a
  GitHub asset.
- Has two stages: the beta (publish above `CurrentVersionCode`, held on v4) and production (move
  `CurrentVersionCode`).
- Requires the local in-place update test to have passed before production.
- Checks that the v4 minimum-version raise has not happened before F-Droid recommends NextGen.

## Questions to settle first

- Whether the alpha lane exists at all, which depends on the staging-prerelease answer in
  `foss-apk-release-deferred`.
- Which operator steps the F-Droid checklist owns on GitLab (the merge request) and which stay
  manual notes.

## Sources

- `.llm/plans/active/alt-distribution/deploy-checklist/00-BRIEF.md`
- `org-shared/docs/ALPHA-DEPLOY.md`
- `org-shared/scripts/alpha-deploy/run-alpha-deploy.sh`
- `docs/proposals/v4-to-v5-migration/14-fdroid.md` § Sequence
