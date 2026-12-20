# 03 — Snapshot and Archive v4 Human Translations (Non-Language-Specific)

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Take one complete, read-only inventory of every human translation from Podverse v4 (merged repos, live locked Hosted Weblate, and open legacy PRs), normalize locale codes, commit the structured preservation archive under `packages/i18n-catalog/archive/v4-human-translations/`, scaffold `docs/localization/V4-TRANSLATION-MIGRATION.md` (the public translator-reassurance index citing all sources), and add the mapping + provenance-report helper script so each per-language PR (`05`–`22`) reads reproducibly from git and emits a verifiable per-language source report.

## Prerequisites

- PR 2 (`feature/i18n-weblate-sparse-overrides`) is merged into `develop`.
- **Operator freeze gate completed:** Stage 1 of [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md) has locked the legacy `podverse` Hosted Weblate project so no new translations arrive on v4 after this snapshot.

## Branch and PR

- Worktree branch: `chore/i18n-v4-translation-archive` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `chore/i18n-v4-translation-archive`. Open a pull request into `develop` titled `Archive v4 human translations for NextGen import (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Hard Constraints

- Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
- **Do NOT close, merge, comment on, or rewrite any legacy pull requests** on `podverse-rn` or `podverse-web`. Read-only fetch only (`gh pr view` / GitHub raw API / Weblate public API).
- **Treat every repo as public:** do not commit personal email addresses, tokens, or session data. Cite public GitHub repos, commit SHAs, PR links, and Hosted Weblate component URLs only.
- Do **not** edit any `originals/` or `overrides/` files in this PR — this PR creates the shared read-only snapshot, provenance index scaffold, and mapping helper only.

## Step-by-Step

1. **Fetch all v4 sources (read-only):**
   - Merged `podverse-rn` (`src/resources/i18n/translations/*.json`, from `../podverse-rn` or `podverse/podverse-rn` default branch on GitHub).
   - Merged `podverse-web` (`develop` branch, `public/locales/*/common.json` on GitHub).
   - Live Hosted Weblate `https://hosted.weblate.org/projects/podverse/` public downloads:
     - Component `podverse-rn` (Podverse Mobile App) — all 19 languages
     - Component `podverse-web` (Podverse Website) — all 19 languages
     - Component `glossary` (Glossary Podverse)
   - Open legacy Weblate PRs (read-only head commit file fetch; leave PRs open):
     - `podverse/podverse-rn#2186` (includes unmerged `ja` and `ta`, plus later `de`, `es`, `fr`, `it`, `ru`, `tr`)
     - `podverse/podverse-web#1313` (includes later `de`, `es`, `fr`, `it`, `ru`, `ta`)
   - Other open legacy translation PRs (read-only head commit file fetch; leave PRs open):
     - `podverse/podverse-rn#2222` (French completion — branch `fr-translations`; contains 858 keys vs `develop`'s 739 and Hosted Weblate's 804, including 54 keys missing from Weblate and 57 keys refined vs `develop` that Weblate did not touch)
     - `podverse/podverse-rn#2216` (Russian Fastlane Android store copy: `fastlane/metadata/android/ru/{title,short_description,full_description}.txt`)
     - `podverse/podverse-rn#2149`, `podverse/podverse-web#888`, `podverse/podverse-web#1028` (English-only v4 wording PRs; archive for reference only, do not treat as non-English overrides)
   - Also check `gh pr list --state open` on both `podverse-rn` and `podverse-web` at snapshot time in case any new translation PR opened after this plan was written.
2. **Fetch Weblate unit state (`/units/`) and use 3-way diffing against `develop` (NEVER naive whole-file override):**
   - For every component (`podverse-rn`, `podverse-web`) and language on live Hosted Weblate, fetch BOTH:
     - `GET /api/translations/podverse/<component>/<lang>/file/` (raw file)
     - `GET /api/translations/podverse/<component>/<lang>/units/` (per-string `fuzzy` / `state` and `last_change` timestamp — critical because `json-nested` file exports cannot represent `fuzzy` flags, and legacy Weblate has hundreds of `fuzzy` strings such as 405 in `lt`, 126 in `fr`, 105 in `nb_NO` on `podverse-rn`!)
   - Never merge two open sources by blindly letting File A overwrite every key of File B. Compute each source's **delta relative to `develop`** (`source[key] !== develop[key]`):
     1. If **only one source** changed or added a key relative to `develop` (for example, `#2222` refined a French key that Weblate left unchanged from `develop`, or Weblate edited a key that `#2222` left unchanged) -> **take that changed/added value automatically** and cite that exact source.
     2. If **both** live Hosted Weblate and an open GitHub PR changed the same key differently relative to `develop` (e.g. the ~60 French keys edited by both `#2222` and Weblate `#2186`) -> prefer non-`fuzzy` over `fuzzy`, and store **both** variants in `variants[]` (with source, commit/edit timestamp, and `fuzzy` flag) so the per-language PR reviews and chooses the best phrasing explicitly.
     3. Compare live Hosted Weblate against `#2186` and `#1313` head commits: if live Weblate has uncommitted or newer edits than the PR branch, live Weblate wins on Weblate-originated changes.
   - Normalize canonical NextGen locale codes (`el` -> `el-GR`, `nb`/`nb_NO`/`nb-NO` -> `nb`, `pt_BR` -> `pt-BR`), write per-locale JSON snapshots under `packages/i18n-catalog/archive/v4-human-translations/locales/<locale>.json` (plus `en-US.json` and `glossary.json`), and preserve Fastlane copy from `podverse-rn#2216` under `packages/i18n-catalog/archive/v4-human-translations/fastlane/`.
   - Record per-entry provenance (`source` label + clickable GitHub PR/commit SHA or Weblate component URL, `weblateState`: `translated` | `fuzzy` | `pr`, `legacyKey`, `englishSource`, `value`, optional `variants[]`). Legacy strings tagged `fuzzy` in Hosted Weblate must **not** be auto-promoted to NextGen sparse `overrides/` without explicit review (prefer confirmed `translated` strings or non-fuzzy human PR strings like `#2222`).
   - Write `packages/i18n-catalog/archive/v4-human-translations/PACKAGES-I18N-CATALOG-ARCHIVE-V4-HUMAN-TRANSLATIONS.md` documenting snapshot date, exact source commit SHAs / PR links, 3-way diff precedence rules, and per-locale string counts (confirmed vs fuzzy vs conflicts). Do not add a second `README.md`.
3. **Scaffold public translator-reassurance doc (`docs/localization/V4-TRANSLATION-MIGRATION.md`):**
   - Document clearly for translators how every v4 human translation was inventoried (listing all clickable sources: merged `podverse-rn` commit, merged `podverse-web` commit, Hosted Weblate v4 snapshot date, and all 6 open legacy PR links), why the legacy Weblate was locked, and how each language's strings map into NextGen sparse `overrides/` or stay preserved in the archive.
   - Include a per-language summary table (18 non-English languages) with columns: Language, v4 Sources Imported, v4 Strings Archived, Imported into NextGen `overrides/`, Preserved in Archive (unmatched), and link to `packages/i18n-catalog/archive/v4-human-translations/reports/<locale>.md`. Leave the count cells empty or marked pending; PR 23 fills them after every locale PR merges. Locale PRs write only their own report and do not edit this shared index.
4. **Add per-language mapping + provenance-report helper (`packages/i18n-catalog/scripts/v4-map-locale.ts`):**
   - Compares `archive/v4-human-translations/locales/<code>.json` against `packages/i18n-catalog/*/originals/en-US.json`.
   - Generates/updates `packages/i18n-catalog/archive/v4-human-translations/reports/<code>.md` listing every v4 human string for that language with its exact cited source (`podverse-rn#2186`, `podverse-web` Hosted Weblate, `podverse-rn#2222`, etc.), legacy key, NextGen override key (if mapped) or `Preserved in archive (no NextGen equivalent)`, so any translator can verify their exact contributions were carried over.
5. **Verify:**
   - Confirm `npm run i18n:compile`, `npm run i18n:validate`, and `npm run i18n:status` pass cleanly and ignore `archive/`.
   - Run `npm run lint` and unit tests for `packages/i18n-catalog`.

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/03-v4-inventory-archive.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
