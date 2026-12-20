# 20 — Swedish (`sv`): Translate Catalogs, Legal Copy, and v4 Human Overrides

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Replace the `sv` English stubs from PR 4 with Swedish translations, legal copy, and preserved v4 human overrides so Swedish reviewers can review one focused pull request.

## Prerequisites

- PR 3 (`chore/i18n-v4-translation-archive`) and PR 4 (`feature/i18n-register-locales`) are merged into `develop`.
- This prompt runs in its own worktree on `feature/i18n-locale-sv`. Do not edit files owned by another locale.

## Branch and PR

- Worktree branch: `feature/i18n-locale-sv` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `feature/i18n-locale-sv`. Open a pull request into `develop` titled `Translate Swedish (sv) catalogs and preserved v4 overrides (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Locale Details

- **Canonical code:** `sv`
- **Legacy v4 code:** `sv`
- **CLDR ICU plural categories:** `one, other`


## Ownership (this locale only)

Edit only:

- `packages/i18n-catalog/{shared,consumer,management,mobile}/originals/sv.json`
- `packages/i18n-catalog/{shared,consumer,management,mobile}/overrides/sv.json`
- `packages/i18n-catalog/archive/v4-human-translations/reports/sv.md`
- `apps/api/legal/terms/sv.md`
- `apps/api/legal/boosts-agreement/sv.md`
- `apps/api/legal/taste-profile-agreement/sv.md`
- this plan file, moved to `.llm/plans/completed/903-weblate-i18n/20-locale-sv.md`

Do **not** edit `SUPPORTED_LOCALES`, `personAppearanceNotification.ts`, `i18nNotifications.ts`, `locales.ts`, `resources.ts`, `icuPlurals.test.ts`, `docs/localization/I18N.md`, `.cursor/rules/i18n-management.mdc`, `docs/localization/V4-TRANSLATION-MIGRATION.md`, or any other locale. PR 4 already registered those shared files. AI-translate this locale's legal markdown in this PR. Those files are not Weblate override files, and this PR must not add them to Weblate.

## Step-by-Step

1. Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
2. Replace the English stub legal markdown with Swedish translations. Keep all `{brand_name}`, `{legal_name}`, `{legal_address}`, `{contact_email}`, and draft comments intact. These files are AI translations, not Weblate overrides.
3. Replace the English stub `originals/sv.json` files across all 4 layers with full AI-translated Swedish. Match every key in `originals/en-US.json`; preserve `{placeholders}`, next-intl XML tags, and Swedish ICU plural forms (`one, other`). Never hardcode `Podverse` or `podverse.fm`.
4. Run `packages/i18n-catalog/scripts/v4-map-locale.ts --locale sv` and write verified human matches into sparse `overrides/sv.json` (`{}` for layers with no matches). Leave unmatched strings in the archive. Do not promote legacy Weblate `fuzzy` strings without explicit review.
5. Generate `packages/i18n-catalog/archive/v4-human-translations/reports/sv.md` listing every v4 Swedish string with its cited source, legacy key, and NextGen override key (or `Preserved in archive`). Do not edit the shared migration index; PR 23 fills that table after every locale PR merges.

## Verification (Agent)

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run i18n:status` (include `sv` human-verified vs needs-review counts in the PR description)
- `npm run lint`, workspace type-check, and unit tests (`packages/i18n-catalog`, `apps/mobile/src/i18n/icuPlurals.test.ts`)

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/20-locale-sv.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
