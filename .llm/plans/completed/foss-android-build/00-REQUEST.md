# Free-software Android build

## Request

i am thinking that we will skip a ".next" version for f-droid since there will not be an internal testing track. we are instead just preparing for podverse to be released as a beta (if available) and then prod replacing the old podverse version on there. If beta is simply not an option for F-Droid, then our work is mainly to anticipate the F-Droid release that is upcoming and just get the bulk of that work done now, even if we don't complete the entire process. If we don't complete the entire process, we should document what steps are remaining and why we are holding off on them for now. We want to get a stable release into beta for iOS and Google Play before we get F-Droid shipped to anyone. But we may want to do some local testing on our own devices with the F-Droid build before that. Remember that the beta will not use the next app ID; it will use the same app ID as v4 uses. As beta is part of the v4 to v5 migration.

Make sure that your plans as you implement this bear in mind that we are anticipating future things like attaching the APK to GitHub releases or Izzy on Droid, but also keep those plans separate if we need to defer them to later. For example, at this time, I do not know that we will even be accepted to Izzy on Droid or a Crescent or Amazon, etc.

I am giving you the ABC plan command, but it may be that the plans already exist for this. But I want you to use the information I just gave you to make revisions to those plans if needed and resolve any open questions that my instructions may resolve, and also ask me questions if you need to about remaining issues. We can answer those questions using the CLI process, perhaps, if there are many after we are on a new work tree.

I am unsure how to answer this question. Have you already looked up the F-Droid GitLab repo for Podverse? Because I believe you should be able to find the old version on there. I am not sure that I have that signing key at this moment. I am thinking if a signing key can be avoided for now, we may want you to create a separate deferred plan for that process. So that we remember it is necessary later without completing that step right now. Also, your plan should integrate at least an explanation documented of how we will handle the migration with F-Droid because I'm not sure how, but it will have to override our v4 version of F-Droid, which is in a repo within the Podverse organization called Podverse-F-Droid. And also, there is a Related GitLab that Fdroid hosts, which should have the Podverse information that's needed there as well. It is not strictly necessary for now, at least. Although, it could be a part of the deferred plans for the local test process to override a local copy of F-Droid for now. We can defer that for later. Although, before we finish a deploy to prod, we will probably need to test that process to ensure migration happens successfully on F-Droid.

## Operator answers

Question: For the F-Droid build we prepare now (application id `com.podverse.fdroid`, local installs only, nothing shipped), how should a test APK behave on a phone that already has the v4 F-Droid app?

Answer, in the operator's words: they are unsure, and they are not sure they have the signing key. If a signing key can be avoided for now, make a separate deferred plan for that process so it is remembered and not done now. The migration explanation is in this set: the later release has to override the v4 F-Droid app. Overriding a local copy of that app can be its own deferred plan. Before a production deploy, that migration has to be tested. Reading the F-Droid GitLab metadata is not required to finish this set.

Settled from the request, so planners do not reopen them:

- No `.next` F-Droid application id. The free-software build uses `com.podverse.fdroid`.
- F-Droid has no internal-testing track to mirror. Do not invent one. Do the bulk of the release preparation now, and do not ship the build to anyone.
- Shipping to anyone waits until a stable iOS and Google Play beta exists. That gate does not block the local build.
- Play and App Store application ids are not this set. Leave `com.podverse.app.next` in place for those stores.
- GitHub Release APK attachment, IzzyOnDroid, Accrescent, and Amazon stay separate deferred plans. Do not assume those stores will accept the app. Do not implement them here.
- The signing key is deferred. This set's local build must not need it.
- A test that replaces an installed v4 F-Droid app is deferred, and it is required before production.

### Review of the first planning pass

The operator kept every planner choice:

> Keep D1 through D28 as the planner wrote them. D14 stays: after the iOS and Google Play beta exists, publish one NextGen build as unstable while F-Droid still recommends 4.16.3.

The API host that plan 30 left open is settled:

> The unstable F-Droid build uses api-beta.podverse.fm. Once F-Droid recommends NextGen, that build uses the production API.

The ABI count stays an open question in the migration doc. Official F-Droid submission stays deferred.

## Glossary

- ".next" version: the application id `com.podverse.app.next`, and the side-by-side id `com.podverse.app.next.foss` in the existing briefs.
- Podverse-F-Droid: the GitHub repository `podverse/podverse-fdroid`.
- F-Droid GitLab: `fdroid/fdroiddata`, file `metadata/com.podverse.fdroid.yml`.
- Izzy on Droid: IzzyOnDroid.
- a Crescent: Accrescent.
- beta, in "stable release into beta for iOS and Google Play": the store beta of the v4-to-v5 app, which the operator says uses the v4 application ids. Not the cluster environment named beta, which is not stood up.

## Orientation

Checked on 1 December 2026.

- Existing briefs, briefing only, no `COPY-PASTA.md`, Overrides section still empty: `.llm/plans/active/alt-distribution/`. Index decision 2 still says alpha free-software builds use `com.podverse.app.next.foss` and must not use `com.podverse.fdroid` yet. This request overrides that decision. Planning steps write only inside this slug. Put the brief edits in an implementation plan's `## Files` (the Overrides section, and any paragraph that would still send an implementer to `com.podverse.app.next.foss`).
- The index already names later sets and says `foss-android-build` depends on nothing: `foss-apk-release`, `foss-listing`, `abcdeploysteps-foss`, `izzyondroid-size`. None of those folders exist. Do not turn them into implementation prompts in this set.
- Write each held topic as its own `.llm/plans/active/<topic>-deferred/00-SUMMARY.md` during planning, not as a prompt in this set. Cover at least: the signing key, the local in-place update test, attaching the APK to GitHub Releases, IzzyOnDroid, Accrescent, and Amazon or other stores. Each file says what it is, why it waits, and what has to be true before it starts. The in-place update test says it is required before a production deploy.
- This set does the bulk that can be done without a signing key and without shipping: the free-software recipe, the dependency scan, the `expo-notifications` Firebase removal or replacement, a locally installable APK, the drift file, and a written migration explanation.
- Migration explanation belongs in this set. The placeholder that says F-Droid planning was deferred is `docs/proposals/v4-to-v5-migration/14-fdroid.md`. It still asks whether NextGen updates `com.podverse.fdroid` in place or uses a new id. This request answers: it has to override the v4 app. The explanation documents that path. It does not perform the signing-key step or the install-over-v4 test.
- Flavor policy and the known blocker: `.cursor/skills/mobile-fdroid-flavors/SKILL.md`. `apps/mobile/fossNativeModules.js` drops Firebase and `expo-iap` when the push provider is `unifiedpush`. `expo-notifications` still links `com.google.firebase:firebase-messaging` on every Android build. The skill says an F-Droid binary is not submittable until that dependency is gone, and local notifications must keep working.
- Play and iOS identity, which this set does not change: `.cursor/rules/mobile-next-store-identity.mdc`. `apps/mobile/app.config.ts` uses `com.podverse.app.next`.
- v4 F-Droid source repo: https://github.com/podverse/podverse-fdroid (`podverse/podverse-fdroid`, public). No checkout at `/Users/mitcheldowney/repos/pv/podverse-fdroid`.
- F-Droid metadata: https://gitlab.com/fdroid/fdroiddata/-/blob/master/metadata/com.podverse.fdroid.yml. `SourceCode` and `Repo` point at `https://github.com/podverse/podverse-fdroid.git`. `CurrentVersion` is `4.16.3`. `CurrentVersionCode` is `105004`. The file has no `AllowedAPKSigningKeys` field and no `Binaries` field.
- Published listing: https://f-droid.org/packages/com.podverse.fdroid/. Version 4.16.3 (105004) is described there as built and signed by F-Droid.
- GitHub Release APK attachment for Obtainium is already https://github.com/podverse/podverse/issues/295. The deferred plan for that channel points at #295. Do not do the work.
- Store rules were last read for the briefs on 18 November 2026. Re-read the policy pages linked from `.llm/plans/active/alt-distribution/fdroid-policy/00-BRIEF.md` before writing plans. Official F-Droid submission stays out of this set.
- Issue for this behavior: https://github.com/podverse/podverse/issues/502

## Model

For the rest of this planning run and the implementation set it assembles, every prompt uses
Cursor Grok 4.7. Keep the reasoning level already written on each plan. Do not select Opus 5.5
or Codex 5.3.

## Issue

https://github.com/podverse/podverse/issues/502
