**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Localization page

`docs/localization/I18N.md` is the short path for adding keys, compiling catalogs, and adding a locale. Leave the page. Fix two facts that are wrong. Do not shorten it, and do not merge it with `packages/i18n-catalog/README.md` or with `.cursor/rules/i18n-management.mdc`.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/localization/I18N.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Mobile compile command

Under `### Per-App Commands`, the web and management-web lines stay:

```bash
npm run i18n-compile -w @podverse/web
npm run i18n-compile -w @podverse/management-web
```

Replace the mobile line. `apps/mobile` is not a root workspace, so `-w @podverse/mobile` does not run. The script is `i18n-compile` in `apps/mobile/package.json`, and `prestart`, `preios`, and `preandroid` already call it.

```bash
npm --prefix apps/mobile run i18n-compile
```

Keep the comment that this is the mobile prestart hook target.

## Notifications special case

In `## Special Case: Notifications Package`, the file path stays `packages/notifications/src/services/notifications/i18nNotifications.ts`.

`NotificationMessageType` in that file has 10 members. Two of them have non-empty strings (`livestream-started` and `livestream-scheduled`). Replace "9 types, only 2 have values" with 10 types, only 2 have values. Do not paste the type list into the page.

## Leave the rest

Do not edit the layer table, the override example, the locale list (`en-US`, `es`, `fr`, `el-GR`), the compile and validate commands, or the best-practices list. Those match `packages/i18n-catalog/scripts/i18n-validate.ts`, `i18n-compile.ts`, and `.github/workflows/i18n.yml`.

The page has no markdown link to retarget. Its URL stays `docs/localization/I18N.md`.

## Moves

none. The page stays at `docs/localization/I18N.md`.
