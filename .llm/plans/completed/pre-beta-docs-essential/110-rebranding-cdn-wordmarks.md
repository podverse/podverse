**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Rebranding page wordmarks

Correct which built-in themes use which header wordmark on the CDN rebranding page, and remove the finished `logo.svg` rename note. Leave the remote-theme guide and the operator sample where they are.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/development/REBRANDING-CDN.md`

## Tests

none

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue. The wordmark list below is a doc correction, not a product bug. Do not run `gh`.

## Moves

none

Pages that stay, with the same paths:

- `docs/development/REBRANDING-CDN.md`
- `docs/operations/branding/REMOTE-CUSTOM-THEMES.md`
- `docs/operations/branding/custom-themes.operator-sample.json`

No merge. No deletion of a page. Inbound links to these three paths stay valid. Do not edit `docs/operations/DOCS-OPERATIONS.md`, `docs/development/DEVELOPMENT.md`, `docs/features/EMBED-PLAYER.md`, `.cursor/`, `AGENTS.md`, `docs/QUICKSTART.md`, or `docs/proposals/`.

## Leave

`docs/operations/branding/REMOTE-CUSTOM-THEMES.md` is the short path for hosting a remote theme pack: quick start, JSON fields, URL rules, and the operator sample versus the E2E fixtures. The "61 keys" count matches the theme-scoped custom properties in the dark section of `packages/ui/src/styles/_themes.scss` (from the first `:root,` through the line `// Light theme`) and each theme in the operator sample. Built-in ids in that page match `getValidThemes()` in `apps/web/src/utils/localSettings/uiTheme.test.ts` (`dark`, `light`, `dracula`, `violet`, `ember`, `dawn`). Do not shorten it and do not edit it.

`docs/operations/branding/custom-themes.operator-sample.json` is the file operators copy. `packages/ui/src/lib/customThemes/customThemesOperatorSample.test.ts` reads `docs/operations/branding/custom-themes.operator-sample.json`, and `.cursor/rules/custom-themes-operator-sample-sync.mdc` globs that path. Do not move or edit the JSON. A path change would be a code and guidance edit, which this set does not plan.

`docs/development/REBRANDING-CDN.md` stays in `docs/development/`. It is the short path for names, logos, favicons, manifest colors, and the 3:1 email banner. `docs/development/DEVELOPMENT.md` indexes it under white-label. `docs/operations/DOCS-OPERATIONS.md` already links it from Branding. The remote-theme page is a different task and already links here. Do not move this file under `docs/operations/branding/`, and do not merge the two pages. The relative link `./env/LOCAL-ENV-OVERRIDES.md` stays valid only while this file stays in `docs/development/`.

Do not add the rectangular-logo height override, and do not add management-web header logos. `apps/management-web/src/config/index.ts` `public.brand` is `name` and `domain` only. The existing management-web sentence on this page is already right.

## Edit

Source of truth: `getBrandLogoSrc` in `apps/web/src/utils/brandLogo.ts`. `light` and `dawn` return `brand.logoLight` (`logo-rectangle.svg`, dark artwork). `dark`, `dracula`, `violet`, `ember`, and the `default` branch return `brand.logoDark` (`logo-rectangle-dark.svg`, light artwork). `UITheme` is `string`, so a remote custom theme id uses that default.

In `docs/development/REBRANDING-CDN.md`, change only the three spots below. Leave every other section, table, link, and filename as it is.

1. Quick-reference row **Light-theme UI wordmark**. In the notes cell, replace `used when the UI theme is **light**` with `used when the UI theme is **light** or **dawn**`. Keep the asset path, the 144×25 size, and the `getBrandLogoSrc` link.

2. Quick-reference row **Dark-theme UI wordmark**. In the notes cell, replace `used for **dark**, **dracula**, and **violet** themes` with `used for **dark**, **dracula**, **violet**, **ember**, and any other theme id, including a remote custom theme`. Keep the asset path and the 144×25 size.

3. Section **In-app header logos (web app only)**. Replace this paragraph:

```markdown
If unset, the app uses bundled assets under `/branding/` in `public/` (defaults:
`logo-rectangle.svg` for light UI, `logo-rectangle-dark.svg` for dark UI).
```

with:

```markdown
If unset, the app uses bundled assets under `/branding/` in `public/` (defaults:
`logo-rectangle.svg` for **light** and **dawn**, `logo-rectangle-dark.svg` for **dark**,
**dracula**, **violet**, **ember**, and any other theme id, including a remote custom theme).
```

4. Delete the paragraph that starts with `**Migrating from `logo.svg` / `logo-dark.svg`:**`. The shipped files and `dev/env-overrides/local/brand.env.example` already use `logo-rectangle.svg` and `logo-rectangle-dark.svg`. No other operator doc still names `logo.svg` or `logo-dark.svg`. Keep the filename convention table above that paragraph, then one blank line, then the `---` before **Embed square brand mark**.

Do not retitle the page. Do not drop the env tables, the bundled-file checklist, or the links to `apps/web/ENV.md`, `apps/api/ENV.md`, or `REMOTE-CUSTOM-THEMES.md`.
