# v4 translation migration

Podverse NextGen is preserving every human translation from Podverse v4. Translators can use this
page to see which sources were inventoried and, after each language lands, how those strings map
into NextGen.

The structured snapshot lives in
[`packages/i18n-catalog/archive/v4-human-translations/`](/packages/i18n-catalog/archive/v4-human-translations/PACKAGES-I18N-CATALOG-ARCHIVE-V4-HUMAN-TRANSLATIONS.md).
Compile and validate ignore that archive.

## Why the legacy Weblate project is locked

The v4 Hosted Weblate project [podverse](https://hosted.weblate.org/projects/podverse/) was locked
on 2026-12-19 so no new v4 translations would arrive after the snapshot. Existing work stays
readable. Open legacy pull requests were left open and were not rewritten.

## Sources inventoried

- Merged mobile app: [`podverse-rn` `develop` @ `84155643c2a881584874357411d1262ac688fc67`](https://github.com/podverse/podverse-rn/commit/84155643c2a881584874357411d1262ac688fc67)
- Merged website: [`podverse-web` `develop` @ `f6bcbfcd443ec917868467ceb8fbd8c5bd2a09b6`](https://github.com/podverse/podverse-web/commit/f6bcbfcd443ec917868467ceb8fbd8c5bd2a09b6)
- Live Hosted Weblate snapshot (2026-12-19):
  [Podverse Mobile App](https://hosted.weblate.org/projects/podverse/podverse-rn/),
  [Podverse Website](https://hosted.weblate.org/projects/podverse/podverse-web/),
  [Glossary Podverse](https://hosted.weblate.org/projects/podverse/glossary/)
- Open legacy pull requests:
  [podverse-rn#2186](https://github.com/podverse/podverse-rn/pull/2186),
  [podverse-web#1313](https://github.com/podverse/podverse-web/pull/1313),
  [podverse-rn#2222](https://github.com/podverse/podverse-rn/pull/2222),
  [podverse-rn#2216](https://github.com/podverse/podverse-rn/pull/2216),
  [podverse-rn#2149](https://github.com/podverse/podverse-rn/pull/2149),
  [podverse-web#888](https://github.com/podverse/podverse-web/pull/888)

[podverse-web#1028](https://github.com/podverse/podverse-web/pull/1028) is an additional English
wording PR archived for reference.

## How strings move into NextGen

Each language pull request reads that language's archive file, maps strings onto NextGen keys,
and writes verified human matches into sparse `overrides/`. Unmatched strings stay in the
archive. Fuzzy v4 Weblate strings stay archived until a reviewer confirms them.

The table below is filled after every locale pull request merges. Until then the count cells stay
pending.

## Per-language summary

| Language                     | v4 Sources Imported | v4 Strings Archived | Imported into NextGen `overrides/` | Preserved in Archive (unmatched) | Report                                                                                    |
| ---------------------------- | ------------------- | ------------------- | ---------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| Greek (`el-GR`)              | pending             | pending             | pending                            | pending                          | [reports/el-GR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/el-GR.md) |
| Spanish (`es`)               | pending             | pending             | pending                            | pending                          | [reports/es.md](/packages/i18n-catalog/archive/v4-human-translations/reports/es.md)       |
| French (`fr`)                | pending             | pending             | pending                            | pending                          | [reports/fr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/fr.md)       |
| Danish (`da`)                | pending             | pending             | pending                            | pending                          | [reports/da.md](/packages/i18n-catalog/archive/v4-human-translations/reports/da.md)       |
| German (`de`)                | pending             | pending             | pending                            | pending                          | [reports/de.md](/packages/i18n-catalog/archive/v4-human-translations/reports/de.md)       |
| Interlingua (`ia`)           | pending             | pending             | pending                            | pending                          | [reports/ia.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ia.md)       |
| Italian (`it`)               | pending             | pending             | pending                            | pending                          | [reports/it.md](/packages/i18n-catalog/archive/v4-human-translations/reports/it.md)       |
| Japanese (`ja`)              | pending             | pending             | pending                            | pending                          | [reports/ja.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ja.md)       |
| Lithuanian (`lt`)            | pending             | pending             | pending                            | pending                          | [reports/lt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/lt.md)       |
| Norwegian Bokmål (`nb`)      | pending             | pending             | pending                            | pending                          | [reports/nb.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nb.md)       |
| Dutch (`nl`)                 | pending             | pending             | pending                            | pending                          | [reports/nl.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nl.md)       |
| Occitan (`oc`)               | pending             | pending             | pending                            | pending                          | [reports/oc.md](/packages/i18n-catalog/archive/v4-human-translations/reports/oc.md)       |
| Portuguese (`pt`)            | pending             | pending             | pending                            | pending                          | [reports/pt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt.md)       |
| Portuguese, Brazil (`pt-BR`) | pending             | pending             | pending                            | pending                          | [reports/pt-BR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt-BR.md) |
| Russian (`ru`)               | pending             | pending             | pending                            | pending                          | [reports/ru.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ru.md)       |
| Swedish (`sv`)               | pending             | pending             | pending                            | pending                          | [reports/sv.md](/packages/i18n-catalog/archive/v4-human-translations/reports/sv.md)       |
| Tamil (`ta`)                 | pending             | pending             | pending                            | pending                          | [reports/ta.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ta.md)       |
| Turkish (`tr`)               | pending             | pending             | pending                            | pending                          | [reports/tr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/tr.md)       |
