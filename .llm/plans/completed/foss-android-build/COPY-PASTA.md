# Free-software Android build — copy-pasta prompts

Issue: https://github.com/podverse/podverse/issues/502

## How to use

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one heading run at the same time. Fast stays off.

Select the **Cursor model** and **Reasoning** in the Cursor UI before pasting a prompt. The lines
above each fence are that selection. They are not part of the paste.

**Optional — one chat runs the whole set:** paste
`Orchestrate .llm/plans/active/foss-android-build/ with .cursor/prompts/plan-orchestrator.md.`
(Cursor Grok 4.7 · medium). It stops at the first blocker. Use the prompts below instead when
you want to read each result before the next prompt starts.

**Optional — run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run foss-android-build`

That starts plan-runner with `--parallel`. It stops at the first blocker.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Cursor Grok 4.7 | extra high | Application id and version code later prompts transcribe |
| 30 | Cursor Grok 4.7 | high | Migration doc from settled facts |
| 31 | Cursor Grok 4.7 | medium | Brief edits from settled facts |
| 11 | Cursor Grok 4.7 | extra high | Network security config on every Android build |
| 12 | Cursor Grok 4.7 | high | Local APK recipe from a settled script shape |
| 13 | Cursor Grok 4.7 | high | Emulator slot beside the existing device script |
| 20 | Cursor Grok 4.7 | high | Patch applied only inside the free-software recipe |
| 40 | Cursor Grok 4.7 | high | Source import check with the gate files named |
| 41 | Cursor Grok 4.7 | extra high | Scan invariants, drift memory, archive, and verification |

## Phase 1 — Identity and the written record

10, 30, and 31 run together. 10 owns the mobile identity files. 30 owns the migration docs. 31 owns the alternate-distribution briefs. None of them edits `release-notes/scratchpad.md`.

- [x] **10 — Free-software Android identity**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/foss-android-build/10-foss-android-identity.md

Prompts 30 and 31 run at the same time. Edit only this plan's Files. Do not edit docs/proposals, .llm/plans, or release-notes/scratchpad.md.

The plan says to append a release scratchpad entry. This prompt shares a phase, so do not edit that file. Copy the plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **30 — F-Droid migration doc**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/foss-android-build/30-fdroid-migration-doc.md

Prompts 10 and 31 run at the same time. Edit only this plan's Files. Do not edit apps, scripts, .cursor, .llm/plans/active/alt-distribution, or release-notes/scratchpad.md.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md. The deferred topic folders already exist. Link them. Do not create them again.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

- [x] **31 — Alternate-distribution brief revisions**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/foss-android-build/31-alt-distribution-brief-revisions.md

Prompts 10 and 30 run at the same time. Edit only this plan's Files. Do not edit apps, scripts, docs/proposals, or release-notes/scratchpad.md.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 2 — Cleartext

11 runs alone, after 10. It keeps plan 10's edits on the shared config files.

- [x] **11 — Android cleartext split**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/foss-android-build/11-android-cleartext-split.md

You run alone in this phase. Plan 10 already edited apps/mobile/app.config.ts and apps/mobile/vitest.config.ts. Keep those edits and add this plan's.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 3 — Build recipe

12 runs alone, after 10 and 11.

- [x] **12 — Free-software build recipe**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/foss-android-build/12-foss-build-recipe.md

You run alone in this phase. Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 4 — Emulator

13 runs alone, after 12. It keeps plan 12's package.json scripts and README.

- [x] **13 — Emulator without Play services**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/foss-android-build/13-foss-emulator-avd.md

You run alone in this phase. Plan 12 already edited the root package.json and apps/mobile/fdroid/README.md. Keep those edits and add this plan's.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 5 — Notifications without Firebase

20 runs alone, after 12 and 13. It keeps the recipe, the README, and the vitest include list.

- [x] **20 — expo-notifications without Firebase**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/foss-android-build/20-expo-notifications-without-firebase.md

You run alone in this phase. Plans 12 and 13 already edited apps/mobile/fdroid/build.sh and apps/mobile/fdroid/README.md. Plans 10 and 11 already edited apps/mobile/vitest.config.ts. Keep those edits and add this plan's.

Append this plan's release scratchpad entry to release-notes/scratchpad.md. Do not change any other entry.

Follow the plan's single Prettier command for .cursor/skills/mobile-fdroid-flavors/SKILL.md. Do not format any other file. Do not run tests or lint.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.
```

## Phase 6 — Source import check

40 runs alone, after 20. It keeps plan 20's vitest include list.

- [x] **40 — Free-software source import check**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/foss-android-build/40-foss-source-import-check.md

You run alone in this phase. Plan 20 already edited apps/mobile/vitest.config.ts. Keep that include list and add this plan's test file.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad.md.

Issue 502 is recorded on the plan. Do not run gh. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 7 — Dependency scan, drift, and archive

41 runs alone, after 20 and 40. It is the last prompt. It keeps the earlier recipe, README, vitest, and flavor-skill edits, appends the missing scratchpad entry, archives the set, and ends with the cumulative verification.

- [x] **41 — Dependency scan, drift, and archive**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/foss-android-build/41-foss-dependency-scan-and-drift.md

You are the last prompt. 00-EXECUTION-ORDER.md is the phase order.

Plans 12 and 20 already edited apps/mobile/fdroid/build.sh and apps/mobile/fdroid/README.md. Plans 10, 11, 20, and 40 already edited apps/mobile/vitest.config.ts. Plan 20 already edited .cursor/skills/mobile-fdroid-flavors/SKILL.md. Keep those edits and add this plan's.

Append this plan's release scratchpad entry to release-notes/scratchpad.md once. Do not change an entry that is already there.

Prompt 10 shared a phase and did not write the scratchpad. Read .artifacts/plan-runner/foss-android-build/10.md. Append its Release notes entry when that heading is not already in the file. Skip an entry that is none.

These prompts ran alone and should already have appended their own entries: 11, 12, 13, and 20. If one of these headings is missing, append that plan's release scratchpad section:

- Android release builds refuse plain HTTP to the API (plan 11)
- Local free-software Android APK (plan 12)
- Emulator without Play services for the free-software APK (plan 13)
- Free-software APK drops Firebase from expo-notifications (plan 20)

Plans 30, 31, and 40 have no scratchpad entry. Do not invent one.

Do not run tests, lint, or formatters. Do not commit or push. Do not run gh. Do not post a comment and do not close issue 502. Do not recommend posting or closing. That waits until the change is on develop.

After the scratchpad is updated, move the whole set:

mv .llm/plans/active/foss-android-build .llm/plans/completed/

Leave the deferred topic folders where they are. They are not part of this set. Do not tick checkboxes. The runner ticks them after you finish.

End your response with the cumulative verification for the whole set. Assume no earlier prompt was tested. The blocks must parse in fish. Do not use a heredoc, a VAR=value prefix, or double brackets. Do not put leave-running Metro, API, or test-assets commands in a block with a one-shot.

Above the first block, say it is the Root tab. The commands are:

npm run lint
npm run type-check:mobile
npm --prefix apps/mobile run test

Above the next prose, say the Android play-mini-player flow proves the E2E debug build still plays plain-HTTP test-assets. Say Mobile E2E Metro, Mobile E2E API, and Mobile E2E test-assets must already be up, Mobile Metro must be stopped first, and Mobile E2E Android must be installed again after this set so the network security config is in that build. Point at apps/mobile/e2e/HOW-TO-RUN.md. Name that install tab Mobile E2E Android and do not put npm run mobile:e2e:android in a fenced block.

Above the second block, say it is the Mobile Maestro tab. The commands are:

npm run mobile:e2e:test -- --platform android play-mini-player
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html

Above the third block, say it is the Mobile tab, and that it runs after the Maestro flow. Say to copy apps/mobile/fdroid/build.env.example to ~/.config/podverse/mobile-fdroid.env and fill the public HTTPS API values before the build. Say grep prints 1 when the recipe restored expo-notifications. Say .artifacts/mobile-fdroid/dependency-scan.json has empty forbidden, dexForbidden, and manifestForbidden arrays, noted may list com.android.installreferrer:installreferrer:2.2, and prebuiltExpoMavenRepos is 20. Say to record apkBytes and totalSeconds from .artifacts/mobile-fdroid/build-info.json. The commands are:

bash scripts/mobile/ensure-devices.sh print-matrix
npm run mobile:fdroid:build
grep -c firebase-messaging apps/mobile/node_modules/expo-notifications/android/build.gradle
npm run mobile:fdroid:emulator

After that block, say the emulator command prints the install command with the serial. The operator runs that printed command, on a device or emulator that does not have the old F-Droid app, then walks the checklist in apps/mobile/fdroid/README.md, including the two notification checks. When the AOSP system image is missing, the emulator command stops and prints an sdkmanager command. That download is the operator's step.

Above the last block, say it is the Mobile tab, and that it runs after the free-software APK is installed, before the next dev Android run. The command is:

npm run mobile:prebuild -- --clean
```
