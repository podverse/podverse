# 05: MetaBoost adopts `@podverse/org-tokens`

Read `00-INDEX.md` first. Requires `@podverse/org-tokens` on npm (plan 04). MetaBoost does not
file GitHub issues for plans.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary MetaBoost checkout.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| metaboost | `feature/org-tokens` | `PV_ROOT/metaboost_feature_org_tokens` | into `develop` |

Create that worktree from `origin/develop` before editing. This branch is MetaBoost's. Do not
create a Podverse `feature/org-tokens` branch in this plan. A symlink into llm-guidance is
edited in `PV_ROOT/llm-guidance` on a clean `main`, with no pull request.

## Goal

MetaBoost web and management-web read themes from `@podverse/org-tokens` and use the org
property names and `data-ui-theme`. The default theme is `graphite`, which looks like today's
MetaBoost dark theme. Saved theme choices survive.

## 1. Mapping table

Read `packages/ui/src/styles/_themes.scss` (16 `--color-*` properties plus
`--textarea-min-rows`) and the org semantic names in
`node_modules/@podverse/org-tokens/dist/css/tokens.css`. Write the old-to-new mapping as a table
at the top of your final message, and use it for every rename below. Use the same mapping the
plan 04 package README lists under "Graphite derivations". If a MetaBoost property has no org
equivalent (`--color-navbar-bg`, `--color-chip-*`, `--textarea-min-rows` are likely), keep it as
a MetaBoost override (step 3).

## 2. Package and styles

- Add `@podverse/org-tokens` to `packages/ui` dependencies.
- `packages/ui/src/styles/_themes.scss` loads the org CSS. Remove the three palette blocks. Keep
  the `[data-theme]` wrapper rule (height, font, background, color), with the selector changed to
  `[data-ui-theme]` and the property names from the mapping.
- `_variables.scss`: color literals that duplicate a theme value (`$color-primary` and so on)
  become aliases to the org `var(--...)`. Spacing, breakpoints, and type stay MetaBoost's own.

## 3. Overrides

`packages/ui/src/styles/_overrides.scss`, loaded after the org tokens: MetaBoost-only properties
from step 1, defined for each MetaBoost theme (`graphite`, `graphite-light`, `dracula`). Values
come from today's `_themes.scss`.

## 4. Renames across components

Replace every old property name with its new name in `packages/ui/src/**/*.scss`,
`apps/web/src/**/*.scss`, `apps/management-web/src/**/*.scss`, and any `var(--color-...)` in TS
or TSX (inline styles, Storybook). About 80 components. Use `rg -l "var\(--color-"` to find them.
No `var()` fallbacks.

## 5. Theme ids and attribute

- `packages/ui/src/lib/settingsCookie.ts`: `THEMES` becomes `['graphite', 'graphite-light',
  'dracula']` (use the `ThemeId` type from org-tokens). Default `graphite`.
- When parsing the cookie, map `dark` to `graphite` and `light` to `graphite-light`, so a saved
  choice keeps working. Add a unit test for that mapping.
- `packages/ui/src/contexts/ThemeContext/`: set `data-ui-theme` instead of `data-theme`.
- `rg -n "data-theme"` across `packages`, `apps`, and `e2e` and update every hit.
- Theme selector labels: `Graphite`, `Graphite Light`, `Dracula`, in both apps' `en-US.json`
  and `es.json` originals.

## 6. Storybook

`packages/ui/.storybook/preview.tsx`: the theme toolbar uses MetaBoost's `THEMES`. Load the org
CSS in `preview.scss`.

## 7. Guidance and docs

Update MetaBoost's styles skill (`.cursor/skills/styles-source-of-truth` if repo-only) and
`packages/ui/PACKAGES-UI.md`: values come from org-tokens, MetaBoost-only properties live in
`_overrides.scss`, and the attribute is `data-ui-theme`. If the skill is a symlink into
`llm-guidance`, edit it in `PV_ROOT/llm-guidance`. Plan 06 imports that repo after this plan is
committed. Do not edit `org-shared/llm` here.

## 8. Tests

Update E2E specs that assert theme attributes or labels. Add the cookie-mapping unit test. Add a
release scratchpad entry (web, management-web: themes renamed, default look unchanged, saved
choices carried over).

## Operator steps (end of your response)

From `PV_ROOT/metaboost_feature_org_tokens`, commit, push `feature/org-tokens`, and open a
pull request into `develop`, using the pull-request block in **Clean branches**. Verification:
`npm run
build`, `npm run lint`, `npm run test:unit`, the theme E2E spec with
`make e2e_test_web_report_spec SPEC=...` and the management-web equivalent, and a Storybook
check. Use the MetaBoost tab names.

## Done when

- No `--color-*` palette values remain in MetaBoost except `_overrides.scss`.
- `graphite` looks like today's dark theme, and a saved `dark` cookie opens in `graphite`.
