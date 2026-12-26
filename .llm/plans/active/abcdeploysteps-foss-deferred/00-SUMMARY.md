# Deploy checklist for the free-software build — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

## What it is

Teaching `.cursor/skills/abcdeploysteps/SKILL.md` the free-software lanes, per
`.llm/plans/active/alt-distribution/deploy-checklist/00-BRIEF.md`:

- `abcdeploysteps podverse alpha` gains a free-software APK lane once the GitHub Release APK
  workflow exists and its repository variable is on.
- `abcdeploysteps podverse fdroid` is a separate checklist for the F-Droid beta and the F-Droid
  production step. It is not a cluster deploy and not an alias of alpha. Until the pipeline
  exists, that word stops with "the free-software pipeline is not in place", the way `beta` stops.
- One line refusing any iOS sideload, IPA, or EU marketplace step.

## Why it waits

- The workflow it would check does not exist (`foss-apk-release-deferred`).
- The F-Droid checklist's steps depend on the metadata merge request (`foss-listing-deferred`)
  and the in-place update test (`fdroid-in-place-update-test-deferred`), neither of which has
  run.
- Nothing public ships to anyone before a stable iOS and Google Play beta exists.
  Pre-public test-only APK work under 2026-12-24 does not add a public alpha lane or F-Droid
  checklist yet.

## What has to be true before it starts

- The workflow name and asset name from `foss-apk-release-deferred`, if that lane ships.
- The F-Droid metadata shape from `foss-listing-deferred`, including how `CurrentVersionCode` is
  held for the beta and moved for production.

## What changed since the brief

The brief assumed the F-Droid listing publishes our signed GitHub APK. On 2026-12-01 that changed:
F-Droid keeps building and signing `com.podverse.fdroid` so v4 installs update in place
(`docs/proposals/v4-to-v5-migration/14-fdroid.md`). So the `fdroid` checklist:

- Confirms the tag F-Droid will build and a version code above the one F-Droid recommends, not a
  GitHub asset.
- Has two stages: the beta (publish above `CurrentVersionCode`, held on v4) and production (move
  `CurrentVersionCode`).
- Requires the local in-place update test to have passed before production.
- Checks that the v4 minimum-version raise has not happened before F-Droid recommends NextGen.

## Questions to settle first

- Whether the alpha lane exists at all, which depends on the staging-prerelease answer in
  `foss-apk-release-deferred`.
- Which operator steps the `fdroid` checklist owns on GitLab (the merge request) and which stay
  manual notes.

## Sources

- `.llm/plans/active/alt-distribution/deploy-checklist/00-BRIEF.md`
- `.cursor/skills/abcdeploysteps/SKILL.md`
- `docs/proposals/v4-to-v5-migration/14-fdroid.md` § Sequence
