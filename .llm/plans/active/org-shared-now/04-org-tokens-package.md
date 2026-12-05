# 04: `@podverse/org-tokens` package

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`.

## Checkout

org-shared is a trunk repo. Edit it only when `git status --short` is empty and the branch is
`main`. If not, stop. Do not create a branch, do not use a worktree, and do not open a pull
request. Do not edit Podverse or MetaBoost.

## Goal

One source for design tokens and themes. Web gets CSS custom properties and SCSS. React Native
gets typed objects. MetaBoost (plan 05) consumes it from npm. Podverse adoption is
`org-shared-later` plan 03, and that plan waits until the Podverse Renovate queue has merged.

## Sources to read

- `PV_ROOT/podverse/packages/ui/src/styles/_variables-root.scss`: non-theme scale on `:root`
  (spacing, radius, type sizes, z-index, and so on).
- `PV_ROOT/podverse/packages/ui/src/styles/_themes.scss`: six themes (`dark` is also `:root`,
  plus `light`, `dracula`, `violet`, `ember`, `dawn`) on `[data-ui-theme='<id>']`.
- `PV_ROOT/podverse/packages/design-tokens/src/tokens.ts` and `uiTheme.ts`: the TypeScript copy
mobile uses today, and its API (`getThemeTokens`, `UITheme`). Keep that API shape so the later
Podverse adoption is a swap.
- `PV_ROOT/podverse/packages/design-tokens/PACKAGES-DESIGN-TOKENS.md`.
- `PV_ROOT/metaboost/packages/ui/src/styles/_themes.scss`: MetaBoost's `light`, `dark`, and
  `dracula` (16 properties each).

## Package layout

```text
packages/tokens/
  package.json        name @podverse/org-tokens, version 0.1.0, type module, sideEffects false
  README.md
  tsconfig.json
  src/
    scale.ts          non-theme tokens
    semantic.ts       the list of theme property names, as a const tuple, and its type
    themes/
      dark.ts light.ts dracula.ts violet.ts ember.ts dawn.ts graphite.ts graphite-light.ts
    themes.ts         ALL_THEME_IDS, DEFAULT_THEME_ID ('dark'), ThemeId, getThemeTokens
    extendTheme.ts    typed deep merge: extendTheme(base, overrides)
    index.ts
  scripts/
    build-css.ts      writes dist/css and dist/scss from the TS source
  test/
    themes.test.ts
    css.test.ts
```

Each theme file exports an object with a value for every semantic name. The type makes a missing
name a compile error.

## Names and values

- Property names and values come from Podverse's SCSS exactly. Generated CSS for the six Podverse
  themes must reproduce today's values. Do not rename or round anything.
- `graphite` is MetaBoost's `dark`. `graphite-light` is MetaBoost's `light`. Map each MetaBoost
  property to the closest Podverse semantic name. For semantic names MetaBoost has no value for,
  derive one from its palette: same neutral gray family, blue primary, and contrast at least as
  high as the matching Podverse `dark` or `light` value. List every derived value in the package
  README under "Graphite derivations" so the operator can review it.
- `dracula`: keep Podverse's palette. Note any MetaBoost dracula value that differs in the README.

## Build output

- `dist/index.js` and `.d.ts` from `tsc`.
- `dist/css/tokens.css`: the `:root` scale, `:root, [data-ui-theme='dark']`, then one block per
  theme. Same selector shape as Podverse today.
- `dist/css/theme-<id>.css`: one theme per file, for apps that ship a subset.
- `dist/scss/_tokens.scss`: `$` variables that alias `var(--...)`, matching the names in
  Podverse's `_variables.scss` so the later Podverse adoption can `@forward` it.

`package.json` `exports`: `"."` (types and JS), `"./css/*"`, `"./scss/*"`. `files`: `dist`.
`build`: tsc, then the CSS script. Use `tsx` or `node --experimental-strip-types` for the script,
whichever works on Node 24 with the fewest dependencies.

## Tests (vitest)

- Every theme defines every semantic name, and no extra names.
- `ALL_THEME_IDS` matches the theme files.
- `extendTheme` overrides one value and leaves the rest alone.
- Snapshot of `dist/css/tokens.css`.
- Parity: parse Podverse's `_themes.scss` and `_variables-root.scss` (read from
  `../../../podverse/...`, skip with a message if the path is missing) and assert the generated
  values match for the six Podverse themes.

Run the build and tests yourself and fix until they pass.

## Release

- `scripts/publish/release.sh <version>` at the repo root: check a clean tree on `main`, bump
  `packages/tokens/package.json`, commit, and tag `org-tokens-v<version>`. It does not push.
- `.github/workflows/publish-org-tokens.yml`: on tags `org-tokens-v*`, install, build, test, then
  `npm publish -w @podverse/org-tokens --access public` using the `NPM_TOKEN` secret. Model it on
  `PV_ROOT/metaboost/.github/workflows/publish-metaboost-signing.yml`.
- Add `release-notes/org-tokens-0.1.0.md` with suggested notes.

## Operator steps (end of your response)

- Review "Graphite derivations" in the package README.
- Commit and push `main`.
- Confirm `npm whoami` has publish rights on `@podverse`. Add the `NPM_TOKEN` repo secret with
  `gh secret set NPM_TOKEN -R podverse/org-shared`. It prompts for the value, so it stays out of
  shell history.
- `./scripts/publish/release.sh 0.1.0`, then `git push origin main` and
  `git push origin org-tokens-v0.1.0`. Watch the publish workflow.

## Done when

- `@podverse/org-tokens@0.1.0` is on npm.
- The parity test proves the six Podverse themes match today's SCSS.
