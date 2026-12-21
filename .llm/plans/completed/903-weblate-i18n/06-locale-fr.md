# 06 — French (`fr`): Import Preserved v4 Human Overrides

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Map preserved v4 French (`fr`) human translations from `packages/i18n-catalog/archive/v4-human-translations/locales/fr.json` onto NextGen sparse `overrides/fr.json` so French reviewers can review a single-language PR.

## Prerequisites

- PR 3 (`chore/i18n-v4-translation-archive`) and PR 4 (`feature/i18n-register-locales`) are merged into `develop`.
- This prompt runs in its own worktree on `feature/i18n-locale-fr`. Do not edit files owned by another locale.

## Branch and PR

- Worktree branch: `feature/i18n-locale-fr` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `feature/i18n-locale-fr`. Open a pull request into `develop` titled `Import v4 human French (fr) translations into overrides (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Ownership (this locale only)

Edit only:

- `packages/i18n-catalog/{shared,consumer,management,mobile}/overrides/fr.json`
- `packages/i18n-catalog/archive/v4-human-translations/reports/fr.md`
- this plan file, moved to `.llm/plans/completed/903-weblate-i18n/06-locale-fr.md`

Do **not** edit `originals/`, `SUPPORTED_LOCALES`, `docs/localization/V4-TRANSLATION-MIGRATION.md`, `docs/localization/I18N.md`, `apps/api/legal/`, or any other locale. Do not close or edit legacy PRs. Leave the existing French legal files unchanged. Legal agreements are not Weblate override files.

v4 sources include live Hosted Weblate (podverse-rn#2186 / podverse-web#1313) AND open human PR podverse-rn#2222 (fr-translations). For the ~60 French keys where both #2222 and Weblate #2186 edited the same key differently relative to develop, inspect variants[] and pick the cleanest non-fuzzy French phrasing (avoid Weblate strings that left English "ARIA HINT –" prefixes).

## Step-by-Step

1. Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
2. Run `packages/i18n-catalog/scripts/v4-map-locale.ts --locale fr` against the archive.
3. Review matches by meaning, tone, and grammatical slot. Adapt legacy placeholders (`{{var}}`, `%s`) to NextGen `{var}` tokens. Skip uncertain matches and leave them in the archive. Verify ICU plural syntax (`one, other`) and next-intl XML tags.
4. Write verified human strings into sparse `packages/i18n-catalog/{shared,consumer,management,mobile}/overrides/fr.json`.
5. Generate `packages/i18n-catalog/archive/v4-human-translations/reports/fr.md` listing every v4 French string with its cited source (including podverse-rn#2222, podverse-rn#2186, podverse-web#1313, and Hosted Weblate), legacy key, and NextGen override key (or `Preserved in archive`). Include matched vs unmatched counts in the PR description. Do not edit the shared migration index; PR 23 fills that table after every locale PR merges.

## Verification (Agent)

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run i18n:status` (include French human-verified count/percentage in the PR description)
- `npm run lint` and `packages/i18n-catalog` unit tests

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/06-locale-fr.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
