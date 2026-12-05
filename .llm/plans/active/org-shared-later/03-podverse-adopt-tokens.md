# 03: Podverse adopts `@podverse/org-tokens`

Read `00-INDEX.md` first. Do not start until this set's gate is open (the Podverse Renovate
queue is finished) and plan 01 of this set is merged in Podverse, so shared skills resolve
through the `org-shared` submodule.

Requires `@podverse/org-tokens` on npm (`org-shared-now` plan 04).

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse checkout.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `feature/org-tokens` | `PV_ROOT/podverse_feature_org_tokens` | into `develop` |

Create that worktree from `origin/develop` before editing. This branch is Podverse's. It is not
MetaBoost's `feature/org-tokens` from `org-shared-now` plan 05. Skill edits land in the sibling
`PV_ROOT/org-shared` checkout on a clean `main`, then this worktree's submodule pointer moves
to that commit. Do not edit a `llm-guidance` checkout.

## Goal

Podverse web, management-web, and mobile read themes from `@podverse/org-tokens`. The hand-kept
copies are gone. `graphite` and `graphite-light` become theme options. Nothing else looks
different.

## First

File a GitHub issue per `plan-github-issue` (new theme options are a behavior change). Search
open issues first. Use its number in the commit message.

## 1. Web styles (`packages/ui`)

- Add `@podverse/org-tokens` to `packages/ui` dependencies at the published version.
- `src/styles/_themes.scss` and `src/styles/_variables-root.scss` stop defining values. They load
  `@podverse/org-tokens/css/tokens.css` (or `@forward` the SCSS) so every importer keeps working.
  Find the importers with `rg -n "variables-root|themes'" apps packages --glob '*.scss'`.
- Keep any Podverse-only property (not in org-tokens) in a new
  `src/styles/_overrides.scss`, loaded after the org tokens. That file is the repo override layer.
  If there are none, leave it out.
- `src/styles/_variables.scss` aliases stay valid. Where org-tokens' SCSS provides the same
  alias, `@forward` it instead of keeping a duplicate.

## 2. Theme ids

Add `graphite` and `graphite-light` everywhere the six ids are listed. Prefer importing
`ALL_THEME_IDS` and `ThemeId` from org-tokens over keeping a second list:

- `packages/ui/src/lib/uiTheme/uiTheme.ts` (`UITheme`, `ALL_POSSIBLE_THEMES`)
- `packages/helpers-config/src/startupValidation.ts` (`SUPPORTED_THEMES`, which validates
  `NEXT_PUBLIC_SUPPORTED_THEMES` and `NEXT_PUBLIC_DEFAULT_THEME`)
- `apps/mobile/src/prefs/uiTheme.ts`, `apps/mobile/src/theme/lightUiThemes.ts` (`graphite-light`
  is a light theme)
- `rg -n "'dawn'"` across `apps` and `packages` for any other list

Podverse's default stays `dark`.

## 3. Labels

Add `settings.ui_theme.graphite` and `settings.ui_theme.graphite_light` (match the existing key
style) in `packages/i18n-catalog/shared/originals/en-US.json` and the other locales' originals,
then compile per the i18n catalog skill. Labels are title case: `Graphite`, `Graphite Light`.

## 4. Mobile

- `apps/mobile/package.json`: replace `@podverse/design-tokens` (`file:../../packages/design-tokens`)
  with `@podverse/org-tokens` at the published version. Update `apps/mobile/package-lock.json`
  with `npm --prefix apps/mobile install`.
- Update every import (`rg -n "@podverse/design-tokens" apps/mobile/src`).
- Keep `createStyles.ts` mobile-only layout rules as they are.

## 5. Remove the old package

Delete `packages/design-tokens`. Remove it from the root workspace config, build order
(`build:packages` script and the **build-order** skill), Docker files, and docs
(`rg -n "design-tokens"` outside `docs/proposals`). Run `make sync_lockfile`, then tell the
operator to run `./scripts/development/update-lockfile-linux.sh`.

## 6. Guidance

- `.cursor/skills/styles-source-of-truth`: token values change only in `org-shared`
  (`packages/tokens`), then the version bumps here. Podverse-only properties go in
  `_overrides.scss`. Remove the instruction to update the SCSS and the TypeScript copy together.
- `.cursor/skills/mobile-theme-parity`: eight theme ids, from org-tokens.
- These skills are symlinks into the `org-shared` submodule after plan 01. Edit the file in
  the sibling `PV_ROOT/org-shared` checkout on `main`, then bump this branch's submodule
  pointer to that commit. Do not edit a `llm-guidance` checkout.

## 7. Tests

- Unit: theme id lists include the new ids. Update tests that assert six themes.
- Web E2E: the theme selector spec offers Graphite and Graphite Light and applies
  `data-ui-theme="graphite"`. Find it with `rg -ln "ui_theme|data-ui-theme" apps/web/e2e`.
- Mobile Maestro: extend the settings theme flow if one exists (`rg -ln -i theme apps/mobile/e2e`).

Add a release scratchpad entry (web, management-web, mobile: two new theme options; shared
token package).

## Operator steps (end of your response)

From `PV_ROOT/podverse_feature_org_tokens`, commit with the issue number, push
`feature/org-tokens`, and open a pull request into `develop`, using the pull-request block in
**Clean branches**. Then
the verification block: `npm run build:packages`, `npm run test:unit`, the theme E2E spec via
`make e2e_test_web_report_spec SPEC=...`, `npm --prefix apps/mobile run test`, and the Maestro
area. Name the terminal tab for each block (`vscode-terminals-commands`).

## Done when

- No theme values are defined in Podverse.
- Six existing themes look the same. The two graphite themes are selectable on web and mobile.
