# Free-software Android build — execution order

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase edit disjoint files and run at the same time.

Every prompt is Cursor Grok 4.7. Fast stays off. Reasoning is the level on that plan: extra high
for 10, 11, and 41; high for 12, 13, 20, 30, and 40; medium for 31. Issue 502 is already
open. Do not open a second issue.

A prompt that shares a phase does not write `release-notes/scratchpad.md`. It puts that plan's
entry in its final message under `Release notes entry`. A prompt that runs alone appends its own
entry. Prompt 41 runs alone, appends any entry a shared phase left in a final message, archives
the set, and carries the cumulative verification.

## Phase 1 — Identity and the written record

Runs after none. Three prompts.

- **10** `10-foss-android-identity.md`. Rows R1, R7, R21.
  Owns `apps/mobile/androidFlavor.js`, `apps/mobile/androidFlavor.test.ts`, `apps/mobile/app.config.ts`, `apps/mobile/app.config.test.ts`, `apps/mobile/fossNativeModules.js`, `apps/mobile/fossNativeModules.test.ts`, `apps/mobile/vitest.config.ts`, `apps/mobile/.env.example`, and `.cursor/rules/mobile-next-store-identity.mdc`. Defers its scratchpad entry.
- **30** `30-fdroid-migration-doc.md`. Rows R2, R3, R4, R5, R8, R13, R14, R16, R17, R18, R19, R20, R29, R30, R31, R37.
  Owns `docs/proposals/v4-to-v5-migration/14-fdroid.md`, `_OVERVIEW.md`, `03-store-identity-and-signing.md`, and `13-forced-migration-and-v4-shutdown.md`. Release scratchpad is none. R14, R19, R29, and R30 also name deferred folders planning already wrote. This plan links them. It does not create those folders again.
- **31** `31-alt-distribution-brief-revisions.md`. Rows R10, R11, R12, R31, R32.
  Owns the eight briefs under `.llm/plans/active/alt-distribution/` listed in that plan. Release scratchpad is none.

No shared path. Mobile config stays with 10. Migration docs stay with 30. Briefs stay with 31.

## Phase 2 — Cleartext

- **11** `11-android-cleartext-split.md`. Runs after 10. Row R35.
  Owns `apps/mobile/plugins/androidNetworkSecurity.js`, `apps/mobile/plugins/androidNetworkSecurity.test.ts`, `apps/mobile/plugins/withPodverseAndroidNetworkSecurity.js`, and keeps plan 10's edits on `apps/mobile/app.config.ts` and `apps/mobile/vitest.config.ts`.
  Runs alone. Appends its own scratchpad entry.

## Phase 3 — Build recipe

- **12** `12-foss-build-recipe.md`. Runs after 10 and 11. Rows R6, R9, R15, R22, R23, R27, R36.
  Owns `scripts/mobile/native-toolchain-env.sh`, `scripts/mobile/run-expo-macos.sh`, `scripts/mobile/eas-build-pre-install.sh`, `apps/mobile/fdroid/build.sh`, `apps/mobile/fdroid/install.sh`, `apps/mobile/fdroid/build.env.example`, `apps/mobile/fdroid/README.md`, the root `package.json`, and `apps/mobile/APPS-MOBILE.md`.
  Runs alone. Appends its own scratchpad entry.

## Phase 4 — Emulator

- **13** `13-foss-emulator-avd.md`. Runs after 12. Row R36.
  Owns `scripts/mobile/ensure-devices.sh` and `.cursor/rules/mobile-ios-simulator.mdc`. Also edits the root `package.json` and `apps/mobile/fdroid/README.md` that plan 12 already edited. Keep those edits.
  Runs alone. Appends its own scratchpad entry.

## Phase 5 — Notifications without Firebase

- **20** `20-expo-notifications-without-firebase.md`. Runs after 12 and 13. Rows R25, R26.
  Owns `apps/mobile/fdroid/patches/expo-notifications+58.1.5.patch`, `apps/mobile/fdroid/expo-notifications-without-firebase.sh`, and `apps/mobile/fdroid/expoNotificationsPatch.test.ts`. Also edits `apps/mobile/fdroid/build.sh`, `apps/mobile/fdroid/README.md`, `apps/mobile/vitest.config.ts`, and `.cursor/skills/mobile-fdroid-flavors/SKILL.md`. Keep the earlier edits in those files.
  Runs alone. Appends its own scratchpad entry.

## Phase 6 — Source import check

- **40** `40-foss-source-import-check.md`. Runs after 20. Row R34.
  Owns `apps/mobile/fdroid/fossSourceImports.js` and `apps/mobile/fdroid/fossSourceImports.test.ts`. Also edits `apps/mobile/vitest.config.ts` after plan 20. Keep that include list.
  Runs alone. Release scratchpad is none.

## Phase 7 — Dependency scan, drift, and archive

- **41** `41-foss-dependency-scan-and-drift.md`. Runs after 20 and 40. Rows R24, R28, R33.
  Owns `apps/mobile/fdroid/scanDependencies.js`, `apps/mobile/fdroid/scanDependencies.test.ts`, `apps/mobile/fdroid/DRIFT.md`, `.cursor/rules/mobile-fdroid-drift.mdc`, and `.cursor/rules/rule-index.mdc`. Also edits `apps/mobile/fdroid/build.sh`, `apps/mobile/fdroid/README.md`, `apps/mobile/vitest.config.ts`, and `.cursor/skills/mobile-fdroid-flavors/SKILL.md`. Keep the earlier edits.
  Runs alone. Appends its own scratchpad entry and plan 10's deferred entry. Then moves the set to `completed/` and ends with the cumulative verification. Does not post or close issue 502.

## Why these prompts are not in one phase

- Plans 10 and 11 both edit `apps/mobile/app.config.ts` and `apps/mobile/vitest.config.ts`.
- Plans 12 and 13 both edit the root `package.json` and `apps/mobile/fdroid/README.md`.
- Plans 12, 20, and 41 all edit `apps/mobile/fdroid/build.sh` and `apps/mobile/fdroid/README.md`.
- Plans 13, 20, and 41 all edit `apps/mobile/fdroid/README.md`.
- Plans 10, 11, 20, 40, and 41 all edit `apps/mobile/vitest.config.ts`.
- Plans 20 and 41 both edit `.cursor/skills/mobile-fdroid-flavors/SKILL.md`.
- `release-notes/scratchpad.md` is not edited by a prompt that shares its phase. Only plan 10 shares a phase and has an entry, so prompt 41 appends that entry.

## Rows

Every ledger row maps to at least one plan. R31 is 30 and 31. R36 is 12 and 13. R14, R19, R29, and R30 are plan 30, which links the deferred folders planning already wrote. The rest are one plan each, listed above.

The ABI count for an official F-Droid build stays an open question in the migration doc. It is not a prompt. Official submission stays in `foss-listing-deferred`.
