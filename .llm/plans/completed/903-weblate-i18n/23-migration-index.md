# 23 — Fill the v4 Translation Migration Index

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

After every per-language PR has merged, fill `docs/localization/V4-TRANSLATION-MIGRATION.md` from the 18 per-language reports so translators can see, in one public index, that their v4 work was inventoried and carried into NextGen.

## Prerequisites

- All locale PRs (`05`–`22`) are merged into `develop`.
- Each locale PR wrote `packages/i18n-catalog/archive/v4-human-translations/reports/<locale>.md`.

## Branch and PR

- Worktree branch: `docs/i18n-v4-migration-index` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `docs/i18n-v4-migration-index`. Open a pull request into `develop` titled `Document v4 translation sources and per-language import counts (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Step-by-Step

1. Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
2. Read every `packages/i18n-catalog/archive/v4-human-translations/reports/<locale>.md` for the 18 non-English locales.
3. Update the per-language table in `docs/localization/V4-TRANSLATION-MIGRATION.md` with exact archived / imported / unmatched counts, source links, and a link to each `reports/<locale>.md`.
4. Confirm the index still cites every v4 source: merged `podverse-rn` and `podverse-web` commits, the Hosted Weblate snapshot, and the open legacy PRs. Do not close or edit those legacy PRs.
5. Confirm `packages/i18n-catalog/archive/v4-human-translations/PACKAGES-I18N-CATALOG-ARCHIVE-V4-HUMAN-TRANSLATIONS.md` still describes snapshot date, SHAs, and 3-way diff rules.

## Verification (Agent)

- `npm run i18n:validate`
- `npm run i18n:status`

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/23-migration-index.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
