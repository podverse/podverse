# Free-software Android build — summary

Request: [00-REQUEST.md](00-REQUEST.md). Issue: https://github.com/podverse/podverse/issues/502 (#502).
Models for the planning steps are in the planning run's `COPY-PASTA.md`. Models for the
implementation prompts are in this set's [COPY-PASTA.md](COPY-PASTA.md). Every prompt is
Cursor Grok 4.7. Reasoning is the level already on that plan.

## Requirement ledger

Rows R1–R20 quote the request. Rows R21–R31 quote the settled list and orientation in
`00-REQUEST.md`. Rows R32–R36 quote the `alt-distribution` briefs, which the request asks us to
revise and which name this set's scope (index table row `foss-android-build`).

- **R1** (area A) "we will skip a ".next" version for f-droid since there will not be an internal testing track" — Plan: 10
- **R2** (area C) "we are instead just preparing for podverse to be released as a beta (if available) and then prod replacing the old podverse version on there" — Plan: 30
- **R3** (area C) "If beta is simply not an option for F-Droid, then our work is mainly to anticipate the F-Droid release that is upcoming and just get the bulk of that work done now, even if we don't complete the entire process." (answer whether F-Droid has any beta, and say so in the doc) — Plan: 30
- **R4** (area C) "If we don't complete the entire process, we should document what steps are remaining and why we are holding off on them for now." — Plan: 30
- **R5** (area C) "We want to get a stable release into beta for iOS and Google Play before we get F-Droid shipped to anyone." — Plan: 30
- **R6** (area A) "But we may want to do some local testing on our own devices with the F-Droid build before that." — Plan: 12
- **R7** (area A) "Remember that the beta will not use the next app ID; it will use the same app ID as v4 uses." (for this set: the free-software build uses `com.podverse.fdroid`) — Plan: 10
- **R8** (area C) "As beta is part of the v4 to v5 migration." — Plan: 30
- **R9** (area A) "bear in mind that we are anticipating future things like attaching the APK to GitHub releases or Izzy on Droid" (the recipe's output must be reusable by those later lanes) — Plan: 12
- **R10** (area C) "but also keep those plans separate if we need to defer them to later" — Plan: 31
- **R11** (area C) "I do not know that we will even be accepted to Izzy on Droid or a Crescent or Amazon, etc." — Plan: 31
- **R12** (area C) "use the information I just gave you to make revisions to those plans if needed and resolve any open questions that my instructions may resolve" — Plan: 31
- **R13** (area C) "Have you already looked up the F-Droid GitLab repo for Podverse? Because I believe you should be able to find the old version on there." — Plan: 30
- **R14** (area C) "if a signing key can be avoided for now, we may want you to create a separate deferred plan for that process" — Plan: 30
- **R15** (area A) "I am not sure that I have that signing key at this moment." (the local build must not need it) — Plan: 12
- **R16** (area C) "your plan should integrate at least an explanation documented of how we will handle the migration with F-Droid" — Plan: 30
- **R17** (area C) "it will have to override our v4 version of F-Droid, which is in a repo within the Podverse organization called Podverse-F-Droid" — Plan: 30
- **R18** (area C) "there is a Related GitLab that Fdroid hosts, which should have the Podverse information that's needed there as well" — Plan: 30
- **R19** (area C) "it could be a part of the deferred plans for the local test process to override a local copy of F-Droid for now. We can defer that for later." — Plan: 30
- **R20** (area C) "before we finish a deploy to prod, we will probably need to test that process to ensure migration happens successfully on F-Droid." — Plan: 30
- **R21** (area A) "Play and App Store application ids are not this set. Leave `com.podverse.app.next` in place for those stores." — Plan: 10
- **R22** (area A) "The signing key is deferred. This set's local build must not need it." — Plan: 12
- **R23** (area A) "the free-software recipe" — Plan: 12
- **R24** (area D) "the dependency scan" — Plan: 41
- **R25** (area B) "the `expo-notifications` Firebase removal or replacement" — Plan: 20
- **R26** (area B) "local notifications must keep working" — Plan: 20
- **R27** (area A) "a locally installable APK" — Plan: 12
- **R28** (area D) "the drift file" — Plan: 41
- **R29** (area C) "Write each held topic as its own `.llm/plans/active/<topic>-deferred/00-SUMMARY.md` during planning … Cover at least: the signing key, the local in-place update test, attaching the APK to GitHub Releases, IzzyOnDroid, Accrescent, and Amazon or other stores. Each file says what it is, why it waits, and what has to be true before it starts." — Plan: 30
- **R30** (area C) "The deferred plan for that channel points at #295. Do not do the work." — Plan: 30
- **R31** (area C) "Re-read the policy pages linked from `.llm/plans/active/alt-distribution/fdroid-policy/00-BRIEF.md` before writing plans. Official F-Droid submission stays out of this set." — Plan: 30, 31
- **R32** (area C) "Index decision 2 still says alpha free-software builds use `com.podverse.app.next.foss` … This request overrides that decision. … Put the brief edits in an implementation plan's `## Files`" — Plan: 31
- **R33** (area D) "cursor rule" (index table, `foss-android-build` ships; the drift rule `mobile-fdroid-drift` from the source-layout brief) — Plan: 41
- **R34** (area D) "Add a source check that fails when a static import of the Firebase packages or `expo-iap` appears outside the files that already gate them." — Plan: 40
- **R35** (area A) "Split cleartext as described. Confirm a release manifest and an E2E manifest." — Plan: 11
- **R36** (area A) "Boot the release APK on an emulator image **without** Play Services. … Measure wall time and APK size." — Plan: 12, 13
- **R37** (area C, step 06) "The unstable F-Droid build uses api-beta.podverse.fm. Once F-Droid recommends NextGen, that build uses the production API." — Plan: 30

## Names fixed now so areas in one wave agree

- Free-software application id: `com.podverse.fdroid`, set only on the free-software build.
  Play and iOS stay `com.podverse.app.next`.
- Free-software build directory: `apps/mobile/fdroid/`. Area A owns the recipe script(s) and
  `apps/mobile/fdroid/README.md` (build and local install). Area D owns
  `apps/mobile/fdroid/DRIFT.md` and the scan and source-check scripts.
- Migration explanation: `docs/proposals/v4-to-v5-migration/14-fdroid.md`, owned by area C.
- Deferred topic folders, written by area C's planning step (not implementation prompts):

| Folder under `.llm/plans/active/` | Topic |
| --- | --- |
| `fdroid-signing-key-deferred/` | Free-software signing key, keystore custody, certificate fingerprint |
| `fdroid-in-place-update-test-deferred/` | Install NextGen over a v4 F-Droid install (local F-Droid copy); required before a production deploy |
| `foss-apk-release-deferred/` | Attaching the APK to GitHub Releases and Obtainium; points at #295 |
| `foss-listing-deferred/` | `fdroiddata` metadata change, Fastlane text, anti-feature audit, AI sentence, official submission |
| `izzyondroid-deferred/` | IzzyOnDroid, after the APK size is measured; acceptance not assumed |
| `accrescent-deferred/` | Accrescent, when they accept new apps; acceptance not assumed |
| `other-android-stores-deferred/` | Amazon and OEM stores; acceptance not assumed |
| `abcdeploysteps-foss-deferred/` | Deploy-checklist lane for the free-software APK and a later `fdroid` checklist |

## Areas

### Area A — Free-software build recipe and identity

- Rows: R1, R6, R7, R9, R15, R21, R22, R23, R27, R35, R36
- Plan number block: 10–19
- Starts from: `apps/mobile/app.config.ts` (package `com.podverse.app.next`, `versionCode`,
  `usesCleartextTraffic`), `apps/mobile/fossNativeModules.js`,
  `apps/mobile/react-native.config.js`, `scripts/mobile/prebuild-macos.sh`,
  `.llm/plans/active/alt-distribution/fdroid-flavor/00-BRIEF.md` and
  `fdroid-source-layout/00-BRIEF.md` § Build recipe shape,
  `.cursor/rules/mobile-next-store-identity.mdc`.
- Depends on: no other area.
- Shares files with: area B (`app.config.ts`, `fossNativeModules.js`,
  `react-native.config.js`), area D (`apps/mobile/fdroid/`, root or mobile `package.json`
  scripts).
- Questions this area answers from the code: how the free-software build gets
  `com.podverse.fdroid` without touching the Play id; how the local APK is signed without the
  free-software key; what a test APK does on a phone that already has v4 F-Droid installed
  (different signature, and v4's `CurrentVersionCode` is `105004`); the `versionCode` the
  free-software build uses relative to `105004`.

### Area B — `expo-notifications` without Firebase

- Rows: R25, R26
- Plan number block: 20–29
- Starts from: `apps/mobile/package.json` (`expo-notifications` `~58.1.5`), the module's
  Android Gradle file under `apps/mobile/node_modules/expo-notifications/android/`,
  `apps/mobile/src/push/` (`fcmTransport.ts`, `configureForegroundPushPresentation.ts`,
  `notificationRouting.ts`, `unifiedPushTransport.ts`),
  `apps/mobile/src/downloads/autoDownloadBackgroundNotificationTask.ts`, the spike order in
  `alt-distribution/fdroid-flavor/00-BRIEF.md` § Why a flag is not enough, and the register in
  `.cursor/skills/mobile-fdroid-flavors/SKILL.md`.
- Depends on: area A (same config files; verification uses A's recipe).
- Shares files with: area A (`app.config.ts`, `fossNativeModules.js`,
  `react-native.config.js`), area D (`.cursor/skills/mobile-fdroid-flavors/SKILL.md`).

### Area C — F-Droid migration explanation, brief revisions, and deferred topics

- Rows: R2, R3, R4, R5, R8, R10, R11, R12, R13, R14, R16, R17, R18, R19, R20, R29, R30,
  R31, R32
- Plan number block: 30–39
- Starts from: `docs/proposals/v4-to-v5-migration/14-fdroid.md` (placeholder),
  `docs/proposals/v4-to-v5-migration/03-store-identity-and-signing.md`,
  `.llm/plans/active/alt-distribution/` (index decisions and Overrides, release-tracks brief),
  the F-Droid metadata and listing URLs in `00-REQUEST.md` § Orientation,
  https://github.com/podverse/podverse-fdroid, and the policy pages linked from
  `alt-distribution/fdroid-policy/00-BRIEF.md`.
- Depends on: no other area. Uses the fixed names above for area A's paths.
- Shares files with: none expected. Area A owns `.cursor/rules/mobile-next-store-identity.mdc`
  if that rule needs an F-Droid line.
- Also writes, during planning, every deferred folder in the table above. Rows R14, R19, R29,
  R30 map to those folders as well as to the migration-doc plan that links them.

### Area D — Free-software compliance checks and drift memory

- Rows: R24, R28, R33, R34
- Plan number block: 40–49
- Starts from: area A's recipe plan (the generated Android project and APK paths), area B's
  plan (what the notification result leaves in the graph), the Gradle and APK scan rules and the
  Android Auto descriptor exception in `alt-distribution/fdroid-flavor/00-BRIEF.md`, the
  `DRIFT.md` layout and agent rules in `alt-distribution/fdroid-source-layout/00-BRIEF.md`,
  `.cursor/skills/mobile-fdroid-flavors/SKILL.md` § F-Droid build gate,
  `.cursor/rules/rule-index.mdc`.
- Depends on: area A (scans A's output), area B (seeds `DRIFT.md` with B's outcome; shares the
  flavor skill).
- Shares files with: area A (`apps/mobile/fdroid/`, `package.json` scripts), area B
  (`.cursor/skills/mobile-fdroid-flavors/SKILL.md`).

## Waves

| Wave | Areas | Why |
| --- | --- | --- |
| 1 | A, C | No plan builds on another plan. C uses the fixed names above. |
| 2 | B | Edits the same config files as A and verifies with A's recipe. |
| 3 | D | Scans A's output, records B's result, and shares the flavor skill with B. |

## Order

First planning pass: Split (01), wave 1 (02 area A, 03 area C), wave 2 (04 area B), wave 3
(05 area D), Review, Close.

Second planning pass, after the first review: the operator kept D1–D28, so those plans stay as
written. Step 06 amends plan 30 for R37 and the same sentences in
`foss-listing-deferred/00-SUMMARY.md`. The ABI count stays an open question. Submission stays in
that deferred folder.

Implementation order is in [00-EXECUTION-ORDER.md](00-EXECUTION-ORDER.md). Every ledger row
maps to a plan. R14, R19, R29, and R30 also name deferred folders that planning already wrote.

## Decisions to review

Each item is a choice a planning step made that the request did not settle: the choice, the main
alternative, and where it lives. The operator kept D1–D28 on 2026-12-01. The answer is under
"### Review of the first planning pass" in `00-REQUEST.md`. R37 is the API host that plan 30 had
left open.

### Step 02 — area A (plans 10–13)

- **D1** (step 02, plan 10) Flavor switch: a separate `MOBILE_ANDROID_FLAVOR` variable decides the build; a `foss` build that does not also set UnifiedPush and billing `unavailable` throws. Alternative: infer the flavor from `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush`.
- **D2** (step 02, plan 10) Version code: major·1,000,000 + minor·1,000 + patch (5.6.0 becomes 5006000); it throws at or below v4's 105004. The Play build sets no `versionCode`. Alternative: EAS remote versioning, which no free-software lane can use.
- **D3** (step 02, plan 10) App name stays "Podverse Next" on the free-software build. Alternative: a different name for that build.
- **D4** (step 02, plan 11) Cleartext split applies to every Android build, Play included. Alternative: change only the free-software build, leaving two manifest paths to maintain.
- **D5** (step 02, plan 11) Only the HTTPS API host refuses plain HTTP, taken from the same env vars as the Android branch of `selectMobileApiBaseUrl`. Alternative: refuse plain HTTP everywhere, which breaks `http://` feed and media URLs.
- **D6** (step 02, plan 12) Build values file is `~/.config/podverse/mobile-fdroid.env`, filled from `apps/mobile/fdroid/build.env.example`. Alternative: a file in `dev/env-overrides/local/`, which the local env pipeline would leak into the dev `.env`.
- **D7** (step 02, plan 12) The recipe clears inherited `EXPO_PUBLIC_*` variables and sets `EXPO_NO_DOTENV=1`. Alternative: trust the shell and `apps/mobile/.env`.
- **D8** (step 02, plan 12) A plain-HTTP API URL fails the free-software build. Alternative: allow one.
- **D9** (step 02, plan 12) Default ABI is `arm64-v8a`, with `--abi all` for a universal APK. Alternative: build all four ABIs by default.
- **D10** (step 02, plan 12) Signing uses the generated debug keystore. Installing over the v4 F-Droid app fails on the signature mismatch; the install script explains that and never uninstalls anything. Alternative: a throwaway local keystore.
- **D11** (step 02, plan 12) Each run records its own wall time; timing on a Debian-like machine waits for the GitHub Actions lane in `foss-apk-release-deferred`. Alternative: a Docker build in this set.
- **D12** (step 02, plan 13) Emulator image is AOSP `default`, API 33, created with `avdmanager`; the script never downloads the image and prints the `sdkmanager` command instead. Alternatives: clone the manual AVD (has Google APIs), or download automatically.

### Step 03 — area C (plans 30–31)

- **D13** (step 03, plans 30 and 31) F-Droid keeps building and signing `com.podverse.fdroid`, so v4 installs update in place. Alternative: F-Droid publishes only an APK we sign (one file for every channel, but every v4 F-Droid user uninstalls and loses local data). Publishing both signatures stays a later option.
- **D14** (step 03, plan 30, marked "Proposed") F-Droid beta: one NextGen build published as "unstable" while F-Droid still recommends 4.16.3, after the stable iOS and Google Play beta exists. Alternative: skip that stage and go straight to recommending NextGen after the local test.
- **D15** (step 03, plan 30, edit to doc 13) The v4 minimum-version raise waits until F-Droid recommends NextGen. Alternative: raise it earlier, which sends v4 F-Droid users to a listing that still recommends v4.
- **D16** (step 03, plan 30, edit to doc 13) On the F-Droid build, the NextGen minimum-version update button opens the F-Droid listing and never downloads an APK. Alternative: keep F-Droid out of that check, as doc 13 says today.

### Step 04 — area B (plan 20)

- **D17** (step 04, plan 20) Patch `node_modules` only while the free-software build runs, then restore from a backup copy. Alternative: `patch-package` for every build, with a Gradle-property conditional.
- **D18** (step 04, plan 20) Force a source build by deleting `local-maven-repo` in the patched copy. Alternative: `expo.autolinking.android.buildFromSource` in `apps/mobile/package.json`, which affects every Android build.
- **D19** (step 04, plan 20) Keep the push-token and topic modules registered as stubs that reject. Alternative: remove them from `expo-module.config.json`, which crashes the package's JavaScript at import.
- **D20** (step 04, plan 20) Pin the patch to the installed version through its file name, checked by the recipe and a unit test. Alternative: allow fuzzy patch matching.
- **D21** (step 04, plan 20) R26 is met by leaving the local-notification code untouched and checking that the startup calls succeed; no Podverse build posts a local notification today, and the UnifiedPush build never shows the permission prompt. Alternative: add an in-app control that posts a test notification.
- **D22** (step 04, plan 20) No JavaScript change; `registerTaskAsync` still runs on the UnifiedPush build. Alternative: skip it when push does not use Firebase.
- **D23** (step 04, plan 20) Fallbacks (unlink the module and write our own notification code, or record the loss in `DRIFT.md`) become a later plan only if the operator's build fails. Alternative: plan the unlink-and-replace fallback now.

### Step 05 — area D (plans 40–41)

- **D24** (step 05, plan 41) Play Install Referrer (`com.android.installreferrer:installreferrer:2.2`, from `expo-application`) is printed and does not fail the local recipe; it stays an open blocker in `DRIFT.md` until removed or an operator override accepts it. Alternative: fail the recipe while the library is present, which blocks the locally installable APK.
- **D25** (step 05, plan 41) The 21 prebuilt Expo `local-maven-repo` directories (20 during the recipe, after `expo-notifications` builds from source) are recorded and do not fail the recipe. Alternative: fail until every Expo module builds from source.
- **D26** (step 05, plan 41) `com.google.mlkit` and `com.google.android.play` fail the release scan if they show up (ML Kit is debug-only in `expo-dev-launcher` today). Alternative: fail only the groups the flavor brief names: Firebase, Play Services, Play Billing, Crashlytics, and ad SDKs.
- **D27** (step 05, plan 40) Type-only imports are allowed. A static import of the Play or StoreKit billing client fails; `createBillingClient.ts` may load those files only with `import()`. Alternative: flag only the npm package specifiers and ignore imports of the wrapper files.
- **D28** (step 05, plan 41) The scan never edits `DRIFT.md`; a person moves a resolved blocker to History. Alternative: the script rewrites Open blockers from the scan output.
