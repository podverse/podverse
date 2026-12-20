# 14 — Norwegian Bokmal (`nb`): Translate Catalogs, Legal Copy, and v4 Human Overrides

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Replace the `nb` English stubs from PR 4 with Norwegian Bokmal translations, legal copy, and preserved v4 human overrides so Norwegian Bokmal reviewers can review one focused pull request.

## Prerequisites

- PR 3 (`chore/i18n-v4-translation-archive`) and PR 4 (`feature/i18n-register-locales`) are merged into `develop`.
- This prompt runs in its own worktree on `feature/i18n-locale-nb`. Do not edit files owned by another locale.

## Branch and PR

- Worktree branch: `feature/i18n-locale-nb` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `feature/i18n-locale-nb`. Open a pull request into `develop` titled `Translate Norwegian Bokmal (nb) catalogs and preserved v4 overrides (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Locale Details

- **Canonical code:** `nb`
- **Legacy v4 code:** `nb, nb_NO, nb-NO`
- **CLDR ICU plural categories:** `one, other`


## Ownership (this locale only)

Edit only:

- `packages/i18n-catalog/{shared,consumer,management,mobile}/originals/nb.json`
- `packages/i18n-catalog/{shared,consumer,management,mobile}/overrides/nb.json`
- `packages/i18n-catalog/archive/v4-human-translations/reports/nb.md`
- `apps/api/legal/terms/nb.md`
- `apps/api/legal/boosts-agreement/nb.md`
- `apps/api/legal/taste-profile-agreement/nb.md`
- this plan file, moved to `.llm/plans/completed/903-weblate-i18n/14-locale-nb.md`

Do **not** edit `SUPPORTED_LOCALES`, `personAppearanceNotification.ts`, `i18nNotifications.ts`, `locales.ts`, `resources.ts`, `icuPlurals.test.ts`, `docs/localization/I18N.md`, `.cursor/rules/i18n-management.mdc`, `docs/localization/V4-TRANSLATION-MIGRATION.md`, or any other locale. PR 4 already registered those shared files. AI-translate this locale's legal markdown in this PR. Those files are not Weblate override files, and this PR must not add them to Weblate.

## Step-by-Step

1. Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
2. Replace the English stub legal markdown with Norwegian Bokmal translations. Keep all `{brand_name}`, `{legal_name}`, `{legal_address}`, `{contact_email}`, and draft comments intact. These files are AI translations, not Weblate overrides.
3. Replace the English stub `originals/nb.json` files across all 4 layers with full AI-translated Norwegian Bokmal. Match every key in `originals/en-US.json`; preserve `{placeholders}`, next-intl XML tags, and Norwegian Bokmal ICU plural forms (`one, other`). Never hardcode `Podverse` or `podverse.fm`.
4. Run `packages/i18n-catalog/scripts/v4-map-locale.ts --locale nb` and write verified human matches into sparse `overrides/nb.json` (`{}` for layers with no matches). Leave unmatched strings in the archive. Do not promote legacy Weblate `fuzzy` strings without explicit review.
5. Generate `packages/i18n-catalog/archive/v4-human-translations/reports/nb.md` listing every v4 Norwegian Bokmal string with its cited source, legacy key, and NextGen override key (or `Preserved in archive`). Do not edit the shared migration index; PR 23 fills that table after every locale PR merges.

## Verification (Agent)

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run i18n:status` (include `nb` human-verified vs needs-review counts in the PR description)
- `npm run lint`, workspace type-check, and unit tests (`packages/i18n-catalog`, `apps/mobile/src/i18n/icuPlurals.test.ts`)

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/14-locale-nb.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
