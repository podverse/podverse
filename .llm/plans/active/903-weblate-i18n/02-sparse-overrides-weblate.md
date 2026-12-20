# 02 — Sparse Human-Verified Overrides, Dynamic Locale Pickers, and Weblate Tooling

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Make `packages/i18n-catalog/*/overrides/*.json` sparse and Weblate-compatible, add `npm run i18n:status` for verification tracking, add the non-destructive Weblate fuzzy-seed script, and refactor locale pickers + `shared` language-name keys so later locale PRs stay isolated to one language.

## Prerequisites

- PR 1 (`chore/i18n-consolidate-keys`) is merged into `develop`.

## Branch and PR

- Worktree branch: `feature/i18n-weblate-sparse-overrides` (created from updated `develop`).
- Commit subjects include `#903`.
- Commit and push `feature/i18n-weblate-sparse-overrides`. Open a pull request into `develop` titled `Make i18n overrides sparse and Weblate-ready (#903)` when `gh pr create` is allowed. Do not merge.
- Under the plan runner, `gh pr create` is not allowed. Push the branch and leave the pull request for the operator.

## Rules

- Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
- Never commit tokens or secrets. Any Weblate API script reads `WEBLATE_API_TOKEN` from the environment and fails cleanly when unset.
- Preserve existing non-empty human overrides (such as `consumer/overrides/el-GR.json` `media_player.auto_queue`).
- Do **not** add the 15 new locales to `SUPPORTED_LOCALES` or `REQUIRED_LOCALES` in this PR. PR 4 registers all 19 locales with English stubs so locale PRs can run in parallel.

## Step-by-Step

1. **Centralize `REQUIRED_LOCALES` inside `packages/i18n-catalog/scripts/`:**
   - Extract `packages/i18n-catalog/scripts/locales.ts` exporting `SOURCE_LOCALE = 'en-US'` and `REQUIRED_LOCALES = ['en-US', 'es', 'fr', 'el-GR'] as const` so `i18n-compile.ts`, `i18n-validate.ts`, and `i18n-status.ts` share one list.
2. **Update [packages/i18n-catalog/scripts/i18n-compile.ts](packages/i18n-catalog/scripts/i18n-compile.ts):**
   - Stop rewriting `overrides/*.json` on disk (remove `syncOverrideStructure` and `writeJsonFile(overridesPath, syncedOverrides)`).
   - Treat a missing `overrides/<locale>.json` file or missing key path inside it as "no override" (fall back to `originals/<locale>.json`).
   - Keep `mergeForCompiled` behavior: any non-empty string at a matching leaf key in `overrides/` wins over `originals/`; write layer and app `compiled/*.json` as before.
3. **Update [packages/i18n-catalog/scripts/i18n-validate.ts](packages/i18n-catalog/scripts/i18n-validate.ts):**
   - Require `overrides/<locale>.json` to exist as a valid JSON object for every non-source locale (`{}` is valid).
   - Allow missing keys in `overrides/` (sparse).
   - Reject **extra/unknown** leaf keys in `overrides/` that do not exist in `originals/en-US.json`.
   - Reject **empty string `""`** values in `overrides/`.
   - Reject non-string leaf values in `originals/` and `overrides/`.
   - Validate placeholder parity (`{name}` tokens and ICU plural variable names/categories) between `originals/en-US.json` and both `originals/<locale>.json` and non-empty `overrides/<locale>.json`.
   - Enforce `en-US` has no override file, and ignore `packages/i18n-catalog/archive/` cleanly.
4. **Prune existing override files to sparse JSON:**
   - Remove all `""` placeholder keys from `packages/i18n-catalog/{shared,consumer,management,mobile}/overrides/{es,fr,el-GR}.json`.
   - Files with zero human overrides become `{}\n`. Preserve `consumer/overrides/el-GR.json` `media_player.auto_queue`.
5. **Pre-populate all 19 language names in `shared` + make locale pickers dynamic:**
   - Add `language.languages.<code>` keys for the 15 upcoming locales (`da`, `de`, `ia`, `it`, `ja`, `lt`, `nb`, `nl`, `oc`, `pt`, `pt-BR`, `ru`, `sv`, `ta`, `tr`) to `packages/i18n-catalog/shared/originals/{en-US,es,fr,el-GR}.json` (using each locale's localized language names matching the existing style in those files). This lets every single-language PR (`08`–`22`) avoid touching other languages' files.
   - Refactor [apps/web/src/components/Settings/Panels/SettingsGeneral/SettingsLocaleSelector.tsx](apps/web/src/components/Settings/Panels/SettingsGeneral/SettingsLocaleSelector.tsx) to build its options from `SUPPORTED_LOCALES` instead of a hardcoded 4-item array.
   - Refactor [apps/management-web/src/components/ManagementLocaleSelector/ManagementLocaleSelector.tsx](apps/management-web/src/components/ManagementLocaleSelector/ManagementLocaleSelector.tsx) to resolve `t(\`languages.\${code}\`)` dynamically for any code in `SUPPORTED_LOCALES` instead of a 4-case `switch`.
   - Refactor [apps/mobile/src/screens/more/settingsLocaleOptions.ts](apps/mobile/src/screens/more/settingsLocaleOptions.ts) to derive from `SUPPORTED_LOCALES` so adding a locale in `SUPPORTED_LOCALES` automatically surfaces it in the mobile picker.
   - Add legacy locale alias normalization (`el` -> `el-GR`, `nb-NO`/`nb_NO` -> `nb`, `pt_BR` -> `pt-BR`, case-insensitive `_` to `-`) in [apps/api/src/lib/membership/membershipComparisonCatalog.ts](apps/api/src/lib/membership/membershipComparisonCatalog.ts) (filtering to `SUPPORTED_LOCALES` so unadded locales still fall back cleanly until their PR lands).
6. **Eliminate static `date-fns/locale/*` client-bundle bloat in [packages/helpers/src/lib/date.ts](packages/helpers/src/lib/date.ts):**
   - `formatDateAbbrev` is imported in 25+ Client Components in `apps/web` and is the only consumer of `date-fns` in the entire monorepo. Statically importing 18 `date-fns/locale/*` modules would ship ~346 KB of unused locale JS to every browser visitor.
   - Replace `formatDateAbbrev`'s `date-fns` call with native `Intl.DateTimeFormat(localeString, { month: 'short', day: 'numeric', year: 'numeric' })` (matching `formatDateTimeAbbrev` right below it and MetaBoost's `format-date.ts`, with try/catch fallback to `'en-US'` for any unsupported runtime locale tag).
   - Remove the unused `date-fns/locale/*` imports, `dateFnsLocales`, `dateFnsLocaleMap`, `getDateFnsLocale`, and `DATE_FNS_LOCALE_IDS` from `packages/helpers/src/lib/date.ts` (and `packages/helpers/src/index.ts` exports if re-exported), remove the `webpack.ContextReplacementPlugin(/date-fns[/\\]locale/, ...)` entry from [apps/web/next.config.mjs](apps/web/next.config.mjs), and remove `date-fns` from `packages/helpers/package.json` if nothing else in `packages/helpers` imports it.
   - Add unit tests in `packages/helpers/src/lib/date.test.ts` verifying `formatDateAbbrev` across locales (including `en-US`, `es`, `fr`, `el-GR`, `ja`, `pt-BR`, `ia`, and invalid locale fallback).
7. **Add `npm run i18n:status` script:**
   - Add `packages/i18n-catalog/scripts/i18n-status.ts`, wire `"i18n:status"` in `packages/i18n-catalog/package.json` and root `package.json`.
   - Report per locale (and per layer with `--by-layer` or `--json`):
     - `en-US`: baseline (`100%` human-verified, total key count).
     - Each non-English locale: total keys, human-verified count (leaf keys in `overrides/`), needs-review count (keys served from `originals/` only), and verified percentage.
8. **Add Weblate fuzzy-seed script and optional workflow:**
   - Add `packages/i18n-catalog/scripts/weblate-seed-originals.ts` (and `"i18n:weblate:seed"` script) that uploads `packages/i18n-catalog/<layer>/originals/<locale>.json` to Hosted Weblate via `POST /api/translations/<project>/<component>/<locale>/file/` with `method=fuzzy`, `conflicts=ignore`, and `background=true` task polling. Support `--dry-run`, `--layer`, and `--locale`, reading `WEBLATE_URL`, `WEBLATE_PROJECT`, and `WEBLATE_API_TOKEN` from env.
   - Add `.github/workflows/weblate-seed.yml` (`workflow_dispatch` + push to `develop` touching `packages/i18n-catalog/*/originals/*.json`, skipped cleanly when `secrets.WEBLATE_API_TOKEN` is unset). Follow `github-actions-yaml` skill (pinned action SHAs).
9. **Add unit tests and update docs/rules:**
   - Add Vitest unit tests under `packages/i18n-catalog/scripts/` covering compile (non-empty override wins, `overrides/` untouched on disk), validate (sparse accepted, extra keys rejected, empty strings rejected, placeholder/ICU parity enforced), and status (baseline + non-English counts).
   - Update `docs/localization/I18N.md` and `.cursor/rules/i18n-management.mdc`.

## Verification (Agent)

- `npm run i18n:compile`
- `npm run i18n:validate`
- `npm run i18n:status`
- Unit tests for `packages/i18n-catalog`, `apps/web/src/i18n/request.test.ts`, and any touched locale-selector tests
- `npm run lint` and type-check on touched workspaces.

## Plan Lifecycle

When this prompt finishes and the branch is pushed, move this file to `.llm/plans/completed/903-weblate-i18n/02-sparse-overrides-weblate.md` in this worktree and include that move in the commit. Leave remaining files in `active/`.
