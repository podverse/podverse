# Operator free-software release checklist — deferred

Briefing only. Parent: [../00-INDEX.md](../00-INDEX.md).

Held on 2026-12-01 in
`.llm/plans/active/operator-foss-release-checklist-deferred/`. The F-Droid listing is built and
signed by F-Droid (parent Overrides), so the F-Droid checklist confirms the tag F-Droid builds,
not a GitHub asset.

Superseded agent deploy-skill context (2026-12-31): alpha deploys are operator-only on the host
through `org-shared/scripts/alpha-deploy/run-alpha-deploy.sh`; see
`org-shared/docs/ALPHA-DEPLOY.md`. Agents never run the wrapper or engine, and no agent deploy
command or checklist skill may be reintroduced.

## Purpose

Say how the operator-only release process learns the free-software APK, F-Droid, and the channels
we are not adding. There is no agent deploy checklist command. Only the operator-only alpha
process handles `alpha`; `beta` and `production` stop, because those clusters do not exist.

## Decision

Do not treat F-Droid as a cluster environment. Do not make an F-Droid checklist an alias of
alpha.

Two checklists, both operator runbook material:

| Lane | When it starts working | What the checklist contains |
| --- | --- | --- |
| Alpha free-software APK lane | The `foss-apk-release` workflow exists and the staging variable is on | The current alpha checklist, plus a free-software APK lane when mobile changed. |
| Stable F-Droid checklist | A clean APK has been published at least once, and the operator is cutting a **stable** listing | Policy re-read, drift file, metadata, reproducible-build check, F-Droid inclusion or update. No cluster pin. No EAS. No Play rollout. |

Until `foss-apk-release` exists, the F-Droid checklist says "the free-software pipeline is not in
place," the same way `beta` stops. The operator runbook should say that in one paragraph so a
future agent does not guess alpha.

Obtainium is not its own lane. The alpha lane's APK is the Obtainium file. The checklist names
the asset and does not add a second build.

IzzyOnDroid is not its own lane. After `izzyondroid-size` says include, the **F-Droid** checklist
gains one operator step: confirm the tagged release IzzyOnDroid watches. It is not part of every
alpha.

iOS does not gain a sideload lane. The alpha checklist keeps TestFlight as it is. The operator
runbook keeps one line: do not add an IPA, AltStore, or EU marketplace step.

OEM stores and Accrescent are absent from both checklists.

## Alpha lane, once the workflow is on

Add a row to the operator alpha runbook's "lanes that may run at the same time" table:

| Lane | Starts when | Terminal |
| --- | --- | --- |
| Free-software APK | Mobile changed, and the staging publish has created the prerelease | **Root**, after the publish letter. The workflow builds the APK. The operator does not run EAS for it. |

The checklist step is a wait on that GitHub job, then a check that the prerelease contains
`podverse-foss-arm64-v8a.apk`. It does not run `make mobile_eas_android_build`. It does not roll
out Play internal testing. Those stay the existing Android steps.

If the repository variable is still off, the lane is one sentence: the APK job is switched off,
and the operator turns it on before this lane is real. Do not hide that.

Server image publish does not wait on the APK, matching the workflow brief.

The drift file is read at the start of any checklist that includes mobile. Open blockers mean the
APK lane is omitted and the reply says why. We do not attach a binary the scan rejects.

## Stable F-Droid checklist

The operator F-Droid checklist writes a temp file on the host (not the git repo). Steps, in
order, each one a person runs:

1. Re-read the policy URLs in the policy brief. Update the date in `apps/mobile/fdroid/DRIFT.md`.
2. Confirm the drift file has no open blocker.
3. Confirm the local in-place update test passed (`fdroid-in-place-update-test-deferred`).
4. Confirm the v4 minimum-version raise has not happened yet. It waits until F-Droid recommends
   NextGen (`docs/proposals/v4-to-v5-migration/14-fdroid.md`).
5. Confirm the tag F-Droid will build and the version code above the one F-Droid recommends today.
6. Confirm the reproducible rebuild, once F-Droid is building it. Until the first inclusion,
   the step is "open or update the `fdroiddata` request" and it stays with the operator.
7. Do not change `com.podverse.app.next`. Do not submit this APK to Play.

This checklist refuses while entry files remain in `release-notes/scratchpad/`, for the same
reason alpha does, when the stable release is what would ship. A docs-only drift-file edit is not
"nothing to ship" if the operator asked for a listing update. The operator runbook should say
that explicitly so the hard stop for empty product diffs does not swallow a metadata fix.

## Later detailed-plan steps (`operator-foss-release-checklist-deferred`)

1. Re-read `org-shared/docs/ALPHA-DEPLOY.md` and keep alpha's hard stops (dirty tree,
   scratchpad, migrations, env).
2. Add the F-Droid section to the operator runbook with the stop condition above.
3. Add the alpha lane table row and the wait-for-asset step.
4. Add the one-line iOS refusal.
5. Do not add Play, EAS, or kubectl steps to the F-Droid checklist.
6. Point the runbook at these briefs for the asset name and the policy URLs, by repo path, so
   the runbook does not grow a second copy of the policy.

## Operator overrides

Running the free-software APK on every alpha before the variable is on is not something the
checklist should improvise. The operator turns the variable on. The checklist notices.

## Out of scope

Writing a checklist on the day of this briefing. Nothing is ready to deploy. Agents never run
alpha deploys or any other deploy command.
