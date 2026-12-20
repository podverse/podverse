# 04 — Register All 19 Locales with English Stubs (Non-Language-Specific)

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Register the full 19-locale set in shared runtime files and add English stub catalogs, empty sparse overrides, and English stub legal markdown for the 15 new locales. After this PR, each locale PR (`05`–`22`) can run in its own worktree without editing shared files.

## Prerequisites

- PR 2 (`feature/i18n-weblate-sparse-overrides`) and PR 3 (`chore/i18n-v4-translation-archive`) are merged into `develop`.

## Branch and PR

- Worktree branch: `feature/i18n-register-locales` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `feature/i18n-register-locales`. Open a pull request into `develop` titled `Register 19 locales with English stub catalogs (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Rules

- Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
- Do **not** write AI translations or v4 human overrides in this PR. Stubs exist so validate, compile, and locale pickers work before the per-language PRs land.
- Do **not** edit `es`, `fr`, or `el-GR` translation files except where a shared language-name key is already present from PR 2.

## Step-by-Step

1. Set `SUPPORTED_LOCALES` in [packages/helpers/src/lib/constants/locales.ts](packages/helpers/src/lib/constants/locales.ts) to:
   `en-US`, `es`, `fr`, `el-GR`, `da`, `de`, `ia`, `it`, `ja`, `lt`, `nb`, `nl`, `oc`, `pt`, `pt-BR`, `ru`, `sv`, `ta`, `tr`.
2. Set `REQUIRED_LOCALES` in [packages/i18n-catalog/scripts/locales.ts](packages/i18n-catalog/scripts/locales.ts) to the same 19 codes.
3. For each of the 15 new locales, copy `originals/en-US.json` to `originals/<locale>.json` in `shared`, `consumer`, `management`, and `mobile`, and write `{}\n` to `overrides/<locale>.json` in those four layers.
4. For each of the 15 new locales, copy `apps/api/legal/terms/en-US.md`, `apps/api/legal/boosts-agreement/en-US.md`, and `apps/api/legal/taste-profile-agreement/en-US.md` to `<locale>.md`.
5. Add `AND_WORD` entries for all 15 new locales in [packages/helpers/src/lib/personAppearanceNotification.ts](packages/helpers/src/lib/personAppearanceNotification.ts) and extend `personAppearanceNotification.test.ts`.
6. Add notification copy for all 15 new locales in [packages/notifications/src/services/notifications/i18nNotifications.ts](packages/notifications/src/services/notifications/i18nNotifications.ts). English stub copy is acceptable here; locale PRs do not edit this shared file. Prefer real translations when the mapping is unambiguous.
7. Register all 15 new locales in [apps/mobile/src/i18n/resources.ts](apps/mobile/src/i18n/resources.ts) and add them to `RENDER_LOCALES` / catalog imports in [apps/mobile/src/i18n/icuPlurals.test.ts](apps/mobile/src/i18n/icuPlurals.test.ts).
8. Confirm locale alias normalization from PR 2 (`el` -> `el-GR`, `nb-NO`/`nb_NO` -> `nb`, `pt_BR` -> `pt-BR`) now matches a registered locale.
9. Update Supported Locales in `docs/localization/I18N.md` and `.cursor/rules/i18n-management.mdc` to list all 19 codes. Note that new-locale catalogs start as English stubs until the matching locale PR replaces them.

## Verification (Agent)

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run i18n:status`
- `npm run lint`, workspace type-check, and unit tests (`packages/helpers`, `packages/i18n-catalog`, `apps/mobile/src/i18n/icuPlurals.test.ts`)

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/04-register-locales.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
