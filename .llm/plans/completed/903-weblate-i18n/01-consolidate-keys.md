# 01 — Consolidate Duplicate Catalog Keys

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Reduce translator workload before adding 15 new languages by consolidating context-safe duplicate English strings across `packages/i18n-catalog/{shared,consumer,management,mobile}` and updating all callsites in `apps/web`, `apps/management-web`, and `apps/mobile`.

A baseline scan found 3,226 total keys with 307 exact-duplicate English groups (542 redundant keys). Consolidate the safe groups while preserving separate keys where grammar, gender, or part of speech varies by context in target languages.

## Branch and PR

- Worktree branch: `chore/i18n-consolidate-keys` (created from clean `develop`).
- Commit subjects include `#903`.
- Commit and push `chore/i18n-consolidate-keys`. Open a pull request into `develop` titled `Consolidate duplicate i18n catalog keys (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Rules

- Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
- Update all 4 existing locales (`en-US`, `es`, `fr`, `el-GR`) in `originals/` together.
- Preserve existing non-empty overrides (`consumer/overrides/el-GR.json` `media_player.auto_queue` if touched).
- Follow `i18n-catalog-layers`: no duplicate key path across `shared+consumer`, `shared+management`, or `consumer+mobile`.
- Follow `generic-login-required-copy`: canonical key is `authentication.login_required`.
- Do not change user-visible English copy or casing except where removing a duplicate points to the exact same English string.

## Step-by-Step

1. **Generate a duplicate audit report (in memory / scratch script, do not commit):**
   - Scan `packages/i18n-catalog/{shared,consumer,management,mobile}/originals/en-US.json`.
   - Group keys by exact English string value and classify each group as **consolidate** vs **keep separate**.
2. **Consolidate unambiguous duplicates:**
   - **Login-required sentences (25 copies of `"Log in to use this feature."`):** consolidate all `features.*.login_prompt` / `instructions.login_to_*` copies onto `authentication.login_required` (check `generic-login-required-copy` rule and update any rule/test references if needed).
   - **Cross-app common UI chrome -> `shared/originals/*.json`** (strings identical across `consumer` and `management`, e.g. `Cancel`, `Close`, `Delete`, `Save`, `Edit`, `Back`, `Next`, `Previous`, `Confirm`, `Remove`, `Search`, `Email`, `Password`, `Title`, `Status`, `ID`, `Actions`, `Try Again`, `Copy`, `Copied`, `Unknown`, `None`, `All`, `Yes`, `No`, `Loading…`, `Notifications`, `Terms of Service`). Pick clean canonical namespaces under `shared` (for example `common.*`, `actions.*`, `misc.*`) that do not collide with any `consumer` or `management` namespace/key path.
   - **Within-layer exact duplicates** in `consumer`, `management`, and `mobile` (e.g. repeated `"Search by Title..."`, `"Add by RSS"`, `"Audio"`, `"Video"`, `"Livestream"`, `"Podcast"`, `"Podcasts"`, `"Episodes"`, `"Clips"`, `"Playlists"`, `"Subscribed"`, `"Failed"`, `"Processor"`, `"Feeds"` where the grammatical role is identical).
3. **Explicitly keep context-sensitive words separate:**
   - Do **not** merge short words whose translation changes with noun gender, case, or verb-vs-noun role across languages (examples: `"Off"`, `"On"`, `"Active"`, `"Open"`, `"Free"`, `"New"`, `"Default"`, `"Source"`, `"Filter"`, `"Clear"`, `"Reset"`, `"More"`, `"Other"`, `"Auto"` when attached to different nouns or controls).
4. **Update all app callsites and tests:**
   - Search every removed key across `apps/web/src/`, `apps/management-web/src/`, `apps/mobile/src/`, and tests (including dynamic key prefixes like `useTranslations('...')` + `t('...')`, `t('namespace.key')`, and test assertions).
   - Verify no dangling references to deleted keys remain anywhere in the repo.
5. **Compile and validate:**
   - Run `npm run i18n:compile` and `npm run i18n:validate`.
   - Record before/after leaf key counts in the PR description.

## Verification (Agent)

Run from the repo root (activate Nix env first if needed):

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run lint`
- `npm run type-check` (or workspace type-checks for `apps/web`, `apps/management-web`, `apps/mobile`)
- Narrow unit tests covering every modified area (including `apps/mobile/src/i18n/icuPlurals.test.ts` and any touched web/management-web/mobile unit tests).

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/01-consolidate-keys.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
