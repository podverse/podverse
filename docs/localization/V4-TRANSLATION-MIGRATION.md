# v4 translation migration

Podverse NextGen is preserving every human translation from Podverse v4. Translators can use this
page to see which sources were inventoried and how those strings map into NextGen.

The structured snapshot lives in
[`packages/i18n-catalog/archive/v4-human-translations/`](/packages/i18n-catalog/archive/v4-human-translations/PACKAGES-I18N-CATALOG-ARCHIVE-V4-HUMAN-TRANSLATIONS.md).
Compile and validate ignore that archive.

## Why the legacy Weblate components are locked

The v4 Hosted Weblate components on [podverse](https://hosted.weblate.org/projects/podverse/)
were locked on 2026-12-19 so no new v4 translations would arrive after the snapshot. Existing
work stays readable. Open legacy pull requests were left open and were not rewritten. NextGen
translations use new catalog components on that same Weblate project.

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
archive. Fuzzy v4 Weblate strings stay archived unless a locale review confirmed them.

Archived counts are the v4 human strings in each language report. Imported counts are those
strings whose mapped NextGen keys are present in sparse `overrides/`. One imported string can
fill more than one NextGen key. Preserved counts are the remaining archived strings.

## Per-language summary

| Language                     | v4 Sources Imported                                                                                                                                                                                                                                   | v4 Strings Archived | Imported into NextGen `overrides/` | Preserved in Archive (unmatched) | Report                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| Greek (`el-GR`)              | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/el/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/el/)                                                                        | 183                 | 103                                | 80                               | [reports/el-GR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/el-GR.md) |
| Spanish (`es`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/es/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/es/)                                                                        | 1337                | 195                                | 1142                             | [reports/es.md](/packages/i18n-catalog/archive/v4-human-translations/reports/es.md)       |
| French (`fr`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/fr/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/fr/), [podverse-rn#2222](https://github.com/podverse/podverse-rn/pull/2222) | 1299                | 234                                | 1065                             | [reports/fr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/fr.md)       |
| Danish (`da`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/da/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/da/)                                                                        | 81                  | 17                                 | 64                               | [reports/da.md](/packages/i18n-catalog/archive/v4-human-translations/reports/da.md)       |
| German (`de`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/de/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/de/)                                                                        | 1336                | 218                                | 1118                             | [reports/de.md](/packages/i18n-catalog/archive/v4-human-translations/reports/de.md)       |
| Interlingua (`ia`)           | none                                                                                                                                                                                                                                                  | 0                   | 0                                  | 0                                | [reports/ia.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ia.md)       |
| Italian (`it`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/it/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/it/)                                                                        | 326                 | 39                                 | 287                              | [reports/it.md](/packages/i18n-catalog/archive/v4-human-translations/reports/it.md)       |
| Japanese (`ja`)              | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ja/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ja/)                                                                        | 81                  | 13                                 | 68                               | [reports/ja.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ja.md)       |
| Lithuanian (`lt`)            | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/lt/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/lt/)                                                                        | 771                 | 90                                 | 681                              | [reports/lt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/lt.md)       |
| Norwegian Bokmål (`nb`)      | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/nb/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/nb/)                                                                        | 1307                | 199                                | 1108                             | [reports/nb.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nb.md)       |
| Dutch (`nl`)                 | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/nl/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/nl/)                                                                        | 648                 | 141                                | 507                              | [reports/nl.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nl.md)       |
| Occitan (`oc`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/oc/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/oc/)                                                                        | 236                 | 99                                 | 137                              | [reports/oc.md](/packages/i18n-catalog/archive/v4-human-translations/reports/oc.md)       |
| Portuguese (`pt`)            | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/pt/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/pt/)                                                                        | 629                 | 120                                | 509                              | [reports/pt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt.md)       |
| Portuguese, Brazil (`pt-BR`) | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/pt_BR/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/pt_BR/)                                                                  | 547                 | 102                                | 445                              | [reports/pt-BR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt-BR.md) |
| Russian (`ru`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ru/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ru/)                                                                        | 1337                | 195                                | 1142                             | [reports/ru.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ru.md)       |
| Swedish (`sv`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/sv/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/sv/)                                                                        | 938                 | 167                                | 771                              | [reports/sv.md](/packages/i18n-catalog/archive/v4-human-translations/reports/sv.md)       |
| Tamil (`ta`)                 | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ta/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ta/)                                                                        | 1337                | 203                                | 1134                             | [reports/ta.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ta.md)       |
| Turkish (`tr`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/tr/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/tr/)                                                                        | 139                 | 28                                 | 111                              | [reports/tr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/tr.md)       |

Interlingua (`ia`) had no non-empty v4 human strings at snapshot time. Russian store copy from
[podverse-rn#2216](https://github.com/podverse/podverse-rn/pull/2216) is archived under
`fastlane/android/ru/` and was not written into catalog `overrides/`.
