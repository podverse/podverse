**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# 31 — Revise the alternate-distribution briefs

The `alt-distribution` briefs were written on 18 November 2026 and still send an implementer to
`com.podverse.app.next.foss`, a staging-prerelease tester story, and an F-Droid listing signed with
our key. The operator's request for #502 overrides those points. Record the overrides in the
index's Overrides section and fix every paragraph that would still steer an implementer wrong.
Planning files only. No product code.

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R10, R11, R12, R31, R32

## Runs after

none

## Files

.llm/plans/active/alt-distribution/00-INDEX.md
.llm/plans/active/alt-distribution/fdroid-release-tracks/00-BRIEF.md
.llm/plans/active/alt-distribution/fdroid-flavor/00-BRIEF.md
.llm/plans/active/alt-distribution/fdroid-policy/00-BRIEF.md
.llm/plans/active/alt-distribution/fdroid-source-layout/00-BRIEF.md
.llm/plans/active/alt-distribution/direct-apk/00-BRIEF.md
.llm/plans/active/alt-distribution/other-android-stores/00-BRIEF.md
.llm/plans/active/alt-distribution/deploy-checklist/00-BRIEF.md

## Tests

None. Planning files under `.llm/plans/` are not formatted or linted.

## Release scratchpad

none

## Settled facts

Use these as given. They come from the operator's request and the planning step's research on
1 December 2026 (also written into `docs/proposals/v4-to-v5-migration/14-fdroid.md` by plan 30).

- The free-software build uses `com.podverse.fdroid` from its first build. No `.next` F-Droid id
  and no `com.podverse.app.next.foss`. Play and the App Store stay `com.podverse.app.next`.
- v4 F-Droid builds (4.16.3 is 105001–105004, one per ABI) are built and signed by F-Droid with a
  key F-Droid holds. NextGen updates them in place only with F-Droid's signature, so F-Droid keeps
  building and signing the listing. The developer-signed-only path is rejected because every v4
  F-Droid user would reinstall. Publishing both signatures is a later option.
- F-Droid has no tester track. Its beta is one build above `CurrentVersionCode`, offered only to
  people who turned on unstable updates. The v4-to-v5 F-Droid beta is that, with
  `CurrentVersionCode` held on 4.16.3.
- Nothing ships to anyone (F-Droid, GitHub Releases, Obtainium, any store) before a stable iOS and
  Google Play beta exists. Local installs on our own phones are fine before that.
- Later sets are held as deferred planning folders under `.llm/plans/active/`:
  `fdroid-signing-key-deferred`, `fdroid-in-place-update-test-deferred`,
  `foss-apk-release-deferred`, `foss-listing-deferred`, `izzyondroid-deferred`,
  `accrescent-deferred`, `other-android-stores-deferred`, `abcdeploysteps-foss-deferred`.
  Acceptance by IzzyOnDroid, Accrescent, Amazon, or another store is not assumed.
- Policy re-read 2026-12-01: no anti-feature changes; the AI policy proposal fdroid/admin 699 is
  still open and now encourages disclosure without requiring it; client issues 3211 (closed
  2026-03-05) and 3403 (closed 2026-09-27) added no flag. Accrescent still is not accepting new
  allowlist requests. IzzyOnDroid's 30 MB rule of thumb is unchanged. The Android developer
  verification guide (updated 2026-11-30) says certified devices worldwide in 2027, and ADB
  installs are unchanged.

## Edits

Keep each brief's voice: short declarative sentences. Write `2026-12-01` for dates.

### `00-INDEX.md`

1. Decision 2. Replace the whole numbered item with:

   ```markdown
   2. **Play and App Store identity stay `com.podverse.app.next`.** The free-software build uses
      the v4 F-Droid id `com.podverse.fdroid` from its first build (Overrides, 2026-12-01).
   ```

1. Decision 3. Append one sentence: `The F-Droid listing itself stays signed by F-Droid
   (Overrides, 2026-12-01).`
1. Decision 4. Append one sentence: `The v4-to-v5 F-Droid beta is the exception (Overrides,
   2026-12-01).`
1. `## Later detailed plan sets`. Add this paragraph directly under the heading, before the
   existing paragraph:

   ```markdown
   As of 2026-12-01, `foss-android-build` is the active set. Every other row below is held as a
   deferred planning folder (Overrides). Those folders are not implementation prompts.
   ```

1. `## Already in the repo`. Replace the bullet
   `- v4 F-Droid id, not to be reused yet: \`com.podverse.fdroid\`` and its continuation line with:

   ```markdown
   - v4 F-Droid id, which the free-software build now uses: `com.podverse.fdroid`
     (`docs/proposals/v4-to-v5-migration/14-fdroid.md`)
   ```

1. `## Overrides`. Replace the paragraph `None yet. When the operator returns, …` with the block
   below. Keep the sentence about newer notes winning.

   ```markdown
   A later planning pass treats a note in this section as newer than the decision list above.

   ### 2026-12-01 — `foss-android-build` (#502)

   1. **Application id.** Decision 2 is replaced. The free-software build uses
      `com.podverse.fdroid` from its first build. There is no `.next` F-Droid id and no
      `com.podverse.app.next.foss`. Play and the App Store stay `com.podverse.app.next`. Builds are
      installed locally on our own phones until shipping opens.
   2. **Signing.** Decisions 3 and 10 no longer cover the F-Droid listing. v4 F-Droid builds are
      built and signed by F-Droid with a key F-Droid holds. F-Droid keeps building and signing
      NextGen so v4 installs update in place. Publishing only our signed APK on F-Droid is
      rejected, because every v4 F-Droid user would reinstall. Our own key, when it exists, signs
      only APKs we publish ourselves. Whether that APK shares the id, and whether F-Droid later
      publishes both signatures, is in `fdroid-signing-key-deferred` and
      `foss-apk-release-deferred`.
   3. **Beta and gate.** Decision 4 is amended. The v4-to-v5 F-Droid beta is one NextGen build
      published above `CurrentVersionCode`, which stays on 4.16.3, so only people with unstable
      updates turned on receive it. Staging tags still never reach F-Droid. Nothing ships to
      anyone, on F-Droid, GitHub, Obtainium, or a store, before a stable iOS and Google Play beta
      exists.
   4. **Later sets.** The sets in the table below are held as deferred planning folders under
      `.llm/plans/active/`: `foss-apk-release-deferred` (with #295), `foss-listing-deferred`,
      `abcdeploysteps-foss-deferred`, and `izzyondroid-deferred`. Four more are new:
      `fdroid-signing-key-deferred`, `fdroid-in-place-update-test-deferred` (required before a
      production deploy), `accrescent-deferred`, and `other-android-stores-deferred`. Acceptance by
      IzzyOnDroid, Accrescent, Amazon, or any other store is not assumed.
   5. **Migration.** `docs/proposals/v4-to-v5-migration/14-fdroid.md` owns the F-Droid migration:
      the in-place update, the signing paths, the beta stage, and the remaining steps.
   6. **Policy re-read.** All linked pages were re-read on 2026-12-01. The anti-feature list is
      unchanged and has no AI flag. fdroid/admin 699 is still an open proposal; it now encourages
      disclosure and does not require it. Client issues 3211 and 3403 are closed with no flag.
   ```

### `fdroid-release-tracks/00-BRIEF.md`

1. `### There is no beta track to keep in sync`. In the Play-versus-free-software table, replace
   the right-hand cells:
   - Internal testing row: `Local installs on our own phones. No GitHub prerelease until
     \`foss-apk-release-deferred\` starts.`
   - Future Play beta row: `One unstable F-Droid build of \`com.podverse.fdroid\`, with
     \`CurrentVersionCode\` held on v4 (parent Overrides, 2026-12-01).`
   - Production row: `F-Droid recommends the NextGen build (\`CurrentVersionCode\` moves). A
     GitHub release APK only if \`foss-apk-release-deferred\` ships.`
1. Under that table, add:

   ```markdown
   The v4-to-v5 beta is the one exception to "no beta on F-Droid" (parent Overrides,
   2026-12-01). It is a single NextGen build of `com.podverse.fdroid` above
   `CurrentVersionCode`, after a stable iOS and Google Play beta exists. Staging tags still never
   reach F-Droid.
   ```

1. `### Application id`. Replace the table with:

   ```markdown
   | Build | Id | When |
   | --- | --- | --- |
   | Play alpha, and the future Play production app until cutover | `com.podverse.app.next` | Unchanged. `.cursor/rules/mobile-next-store-identity.mdc` |
   | Free-software build | `com.podverse.fdroid` | From the first build. Local installs only until shipping opens. A locally signed build cannot update an F-Droid-signed install. |
   | v4 F-Droid, already in the wild | `com.podverse.fdroid`, 105001–105004, signed by F-Droid | NextGen updates it in place with a higher version code and F-Droid's signature. |
   | F-Droid production | `com.podverse.fdroid`, version code above 105004 | `CurrentVersionCode` moves to NextGen in the Play and App Store production window. |
   ```

1. Replace the two paragraphs and two bullets starting `The cutover has a signing choice that this
   brief does not settle` through `Do not block alpha on it.` with:

   ```markdown
   Settled on 2026-12-01 (parent Overrides). F-Droid keeps building and signing
   `com.podverse.fdroid`, so v4 installs update in place. Publishing only our signed APK on F-Droid
   is rejected, because every v4 F-Droid user would reinstall. F-Droid can later publish both its
   signature and ours for each version; that waits for a reproducible build and our own key
   (`fdroid-signing-key-deferred`). The explanation is
   `docs/proposals/v4-to-v5-migration/14-fdroid.md`.
   ```

1. `### Signing key`, first bullet. Replace `One key for every free-software APK we publish.` with
   `One key for every free-software APK we sign ourselves (GitHub, IzzyOnDroid, Accrescent). The
   F-Droid listing is signed by F-Droid.` Keep the rest of that bullet. Add a last bullet:
   `- Held in \`fdroid-signing-key-deferred\`. No APK leaves our machines before it exists.`
1. `### Android developer verification`. Replace `register \`com.podverse.app.next.foss\` and this
   signing certificate in that console. If F-Droid also signs a copy, add their certificate as an
   additional key on that package.` with `register \`com.podverse.fdroid\` in that console. F-Droid
   holds that package's signing key, so the registration follows fdroid/admin 665. Add our own
   certificate as an additional key only if we publish our own APK under that id.` Then add one
   sentence at the end of the section's first paragraph block: `Re-read on 2026-12-01: the guide
   (updated 2026-11-30) names certified devices worldwide in 2027, and ADB installs are unchanged.`
1. `## Later detailed-plan steps`. Step 1: replace with `1. Set the free-software \`applicationId\`
   to \`com.podverse.fdroid\` only on that build. Leave \`app.config.ts\`'s Play package on
   \`com.podverse.app.next\`.` Step 5: replace with `5. Do not edit \`fdroid/fdroiddata\` or
   \`podverse/podverse-fdroid\` from \`foss-android-build\`.` Change `foss-listing` to
   `foss-listing-deferred` in the paragraph above the steps.
1. `## Operator overrides`. Replace the first bullet with `- Taken on 2026-12-01 for the
   free-software build (parent Overrides): it uses \`com.podverse.fdroid\`, installed locally only.
   No build reaches v4 F-Droid users before the F-Droid beta.`

### `fdroid-flavor/00-BRIEF.md`

1. In `## Decision`, replace `- application id \`com.podverse.app.next.foss\` (see the tracks
   brief)` with `- application id \`com.podverse.fdroid\`, the v4 F-Droid id (see the tracks brief
   and the parent Overrides)`.

### `fdroid-policy/00-BRIEF.md`

1. Under the `Research date: 18 November 2026.` paragraph, add: `Re-read on 2026-12-01 for
   \`foss-android-build\`. The anti-feature list did not change. The AI notes below are updated.`
1. `## What F-Droid requires`, item 5. Replace `See the tracks brief for the id we will use before
   production cutover.` with `The free-software build uses the existing listing id
   \`com.podverse.fdroid\` (tracks brief).`
1. Item 8. Replace `We take that path so the GitHub APK and the F-Droid APK are the same file.
   Details are in the tracks brief.` with `The F-Droid listing stays F-Droid-signed so v4 installs
   update in place (parent Overrides, 2026-12-01). Publishing our signature as well waits in
   \`fdroid-signing-key-deferred\`.`
1. `## AI`. After the 699 bullet's first sentence, add: `As of 2026-12-01 it is still an open
   proposal, adapted from a Debian resolution. It encourages contributors to disclose AI
   assistance and does not require it.` In the proposed-flags bullet, add: `Both are closed (3211
   on 2026-03-05, 3403 on 2026-09-27) and neither added a flag.`
1. Rename the heading `## Later detailed-plan steps (\`foss-listing\`)` to
   `## Later detailed-plan steps (\`foss-listing-deferred\`)`. Replace step 6 with `6. Write the
   change to the existing \`metadata/com.podverse.fdroid.yml\`: source repository, NextGen recipe,
   update check, and \`CurrentVersionCode\` held for the beta. It is an update to a listed app, not
   a new inclusion request. Do not open the merge request until the scan is clean and the gate in
   the parent Overrides has opened.`

### `fdroid-source-layout/00-BRIEF.md`

1. At the end of the paragraph that starts `We do not revive \`podverse-fdroid\``, add: `At
   cutover the fdroiddata metadata moves its source repository to this monorepo, and
   \`podverse-fdroid\` gets a README pointer and is archived (\`foss-listing-deferred\`). Until
   then, do not push a numeric tag to \`podverse-fdroid\`: the F-Droid bot builds any tag matching
   \`^[0-9.]+$\`.`

### `direct-apk/00-BRIEF.md`

1. Directly under `Briefing only. Parent: [../00-INDEX.md](../00-INDEX.md).`, add:

   ```markdown
   Held on 2026-12-01 in `.llm/plans/active/foss-apk-release-deferred/` (#295). Nothing is attached
   to a release before a stable iOS and Google Play beta exists and our signing key exists. Open:
   an APK under `com.podverse.fdroid` signed with our key cannot update, or be updated by, the
   F-Droid-signed build (parent Overrides).
   ```

1. Rename `## Later detailed-plan steps (\`foss-apk-release\`)` to
   `## Later detailed-plan steps (\`foss-apk-release-deferred\`)`.

### `other-android-stores/00-BRIEF.md`

1. Directly under the Parent line, add:

   ```markdown
   Held on 2026-12-01: IzzyOnDroid in `izzyondroid-deferred`, Accrescent in
   `accrescent-deferred`, and the device-maker stores in `other-android-stores-deferred`, all
   under `.llm/plans/active/`. Acceptance by any of them is not assumed. Re-read 2026-12-01:
   IzzyOnDroid's 30 MB rule of thumb is unchanged, and Accrescent is still not accepting new
   allowlist requests.
   ```

1. In the decision table, replace the Official F-Droid row's middle and right cells with `They
   compile and sign \`com.podverse.fdroid\` (parent Overrides, 2026-12-01)` and `Yes, after a
   stable iOS and Google Play beta. One unstable build is the F-Droid beta.`
1. Rename `## Later detailed-plan steps (\`izzyondroid-size\`)` to
   `## Later detailed-plan steps (\`izzyondroid-deferred\`)`.

### `deploy-checklist/00-BRIEF.md`

1. Directly under the Parent line, add:

   ```markdown
   Held on 2026-12-01 in `.llm/plans/active/abcdeploysteps-foss-deferred/`. The F-Droid listing is
   built and signed by F-Droid (parent Overrides), so the `fdroid` checklist confirms the tag
   F-Droid builds, not a GitHub asset.
   ```

1. `## Stable F-Droid checklist`. Replace step 3 with `3. Confirm the tag F-Droid will build and
   the version code above the one F-Droid recommends today.` Insert two steps after step 2 and
   renumber:
   - `Confirm the local in-place update test passed (\`fdroid-in-place-update-test-deferred\`).`
   - `Confirm the v4 minimum-version raise has not happened yet. It waits until F-Droid recommends
     NextGen (\`docs/proposals/v4-to-v5-migration/14-fdroid.md\`).`
1. Rename `## Later detailed-plan steps (\`abcdeploysteps-foss\`)` to
   `## Later detailed-plan steps (\`abcdeploysteps-foss-deferred\`)`.

## Self-check

Grep `.llm/plans/active/alt-distribution/` for `app.next.foss`, `not to be reused`, and
`Do not publish NextGen under this id`. Each must return nothing, except the history sentence in
Overrides item 1 that names `com.podverse.app.next.foss` as dropped.

## What stays true

- `ios-distribution/00-BRIEF.md` is unchanged.
- No brief gains an implementation step for a deferred lane.
- The briefs stay briefing only; no `COPY-PASTA.md` is added to `alt-distribution/`.
