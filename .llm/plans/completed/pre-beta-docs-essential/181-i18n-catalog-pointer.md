**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# i18n catalog pointer

`docs/localization/I18N.md` is the task page for adding keys, compiling catalogs, and adding a locale. `packages/i18n-catalog/README.md` repeats that page's layer table. Replace the README with the path-named directory doc, reduced to a pointer. Do not copy the layer table, the merge table, or the script list onto the new page. Do not edit `docs/localization/I18N.md`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

141

Plan 141 keeps `docs/localization/I18N.md` as the task page and does not merge it with the package README. This plan runs after that page is saved. Do not add the layer table to `I18N.md`.

## Files

- packages/i18n-catalog/PACKAGES-I18N-CATALOG.md
- packages/i18n-catalog/README.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

- `packages/i18n-catalog/README.md` → `packages/i18n-catalog/PACKAGES-I18N-CATALOG.md`

Create `PACKAGES-I18N-CATALOG.md` with this text, then delete `README.md`.

```markdown
# `@podverse/i18n-catalog`

Layered translation source for web, management-web, and mobile.

How to add keys, compile, and add a locale: [I18N](/docs/localization/I18N.md).
```

The documentation convention names a directory doc after the path (`packages/i18n-catalog/` → `PACKAGES-I18N-CATALOG.md`). The root `README.md` stays the only README. Do not leave `packages/i18n-catalog/README.md` in place as a second copy.

## Leave these package pages

Do not edit them. Each one is already the short path for that package:

- `packages/design-tokens/PACKAGES-DESIGN-TOKENS.md` — React Native theme tokens and the web SCSS files they mirror
- `packages/external-services-apple-app-store/PACKAGES-EXTERNAL-SERVICES-APPLE-APP-STORE.md` — adapter exports and Xcode StoreKit mode. Operator sandbox setup stays on `docs/billing/BILLING-APPLE-SANDBOX.md`
- `packages/external-services-google-play/PACKAGES-EXTERNAL-SERVICES-GOOGLE-PLAY.md` — adapter exports
- `packages/integrations-web/PACKAGES-INTEGRATIONS-WEB.md` — package exports. It already points at `docs/operations/integrations/INTEGRATIONS-WEB.md`. The env template it names, `infra/config/env-templates/integrations.env.example`, is in the tree
- `packages/ui/PACKAGES-UI.md` — shared component contracts (NavBar, chips, forms, modal, tables)
- `packages/playback-core/PACKAGES-PLAYBACK-CORE.md` — plan 182 fixes one link in this file. Do not edit it here

Do not edit `.cursor/`. The inbound link is `.cursor/rules/i18n-management.mdc`, which still points at `packages/i18n-catalog/README.md`. Area V changes that URL. Do not rewrite the rule.
