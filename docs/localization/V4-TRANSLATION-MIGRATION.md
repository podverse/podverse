# v4 translation migration

Podverse NextGen carries confirmed v4 human translations into sparse `overrides/` wherever the
NextGen English still has the same meaning and grammatical slot. Unmatched, fuzzy, rewritten,
wrong-sense, and v4-only strings stay in the archive. Translators can use this page and the
per-language reports to review every mapping decision.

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

Each language report is the review record. A confirmed v4 string is imported when:

- The NextGen English matches exactly, or differs only by capitalization or trailing punctuation.
- Placeholders can be rewritten from `{{var}}` or `%s` to the NextGen `{var}` tokens, and XML tags
  still match.
- The v4 sense still fits the NextGen key. Wrong-sense strings such as Spanish `Clip` = `Acortar`
  and `Balance` = `Equilibrio` stay in the archive.
- An ambiguous English label is written only onto NextGen keys whose current original already
  matches the v4 text, so those keys can be marked human verified.
- NextGen casing is kept. A casing-only difference still counts as human verified.
- An override already on `develop` after the first migration stays unchanged.

Fuzzy v4 Weblate strings, rewritten English, token-overlap matches such as `Find` to `Find Us`,
and v4-only UI stay in the archive. Interlingua (`ia`) had no v4 human strings.

Archived counts are the v4 human strings in each language report. Imported or kept counts are
those strings whose mapped NextGen keys are present in sparse `overrides/` after this review.
One imported string can fill more than one NextGen key. Preserved counts are the remaining
archived strings.

## Per-language summary

| Language                     | v4 Sources Imported                                                                                                                                                                                                                                   | v4 Strings Archived | Imported or kept in NextGen `overrides/` | Preserved in Archive | Override keys after review | Report                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------------- | -------------------- | -------------------------- | ----------------------------------------------------------------------------------------- |
| Greek (`el-GR`)              | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/el/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/el/)                                                                        | 183                 | 110                                      | 73                   | 128                        | [reports/el-GR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/el-GR.md) |
| Spanish (`es`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/es/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/es/)                                                                        | 1337                | 331                                      | 1006                 | 292                        | [reports/es.md](/packages/i18n-catalog/archive/v4-human-translations/reports/es.md)       |
| French (`fr`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/fr/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/fr/), [podverse-rn#2222](https://github.com/podverse/podverse-rn/pull/2222) | 1299                | 323                                      | 976                  | 287                        | [reports/fr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/fr.md)       |
| Danish (`da`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/da/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/da/)                                                                        | 81                  | 21                                       | 60                   | 20                         | [reports/da.md](/packages/i18n-catalog/archive/v4-human-translations/reports/da.md)       |
| German (`de`)                | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/de/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/de/)                                                                        | 1336                | 352                                      | 984                  | 324                        | [reports/de.md](/packages/i18n-catalog/archive/v4-human-translations/reports/de.md)       |
| Interlingua (`ia`)           | none                                                                                                                                                                                                                                                  | 0                   | 0                                        | 0                    | 0                          | [reports/ia.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ia.md)       |
| Italian (`it`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/it/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/it/)                                                                        | 326                 | 57                                       | 269                  | 56                         | [reports/it.md](/packages/i18n-catalog/archive/v4-human-translations/reports/it.md)       |
| Japanese (`ja`)              | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ja/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ja/)                                                                        | 81                  | 14                                       | 67                   | 11                         | [reports/ja.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ja.md)       |
| Lithuanian (`lt`)            | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/lt/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/lt/)                                                                        | 771                 | 146                                      | 625                  | 163                        | [reports/lt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/lt.md)       |
| Norwegian Bokmål (`nb`)      | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/nb/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/nb/)                                                                        | 1307                | 309                                      | 998                  | 291                        | [reports/nb.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nb.md)       |
| Dutch (`nl`)                 | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/nl/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/nl/)                                                                        | 648                 | 220                                      | 428                  | 198                        | [reports/nl.md](/packages/i18n-catalog/archive/v4-human-translations/reports/nl.md)       |
| Occitan (`oc`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/oc/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/oc/)                                                                        | 236                 | 158                                      | 78                   | 154                        | [reports/oc.md](/packages/i18n-catalog/archive/v4-human-translations/reports/oc.md)       |
| Portuguese (`pt`)            | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/pt/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/pt/)                                                                        | 629                 | 171                                      | 458                  | 145                        | [reports/pt.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt.md)       |
| Portuguese, Brazil (`pt-BR`) | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/pt_BR/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/pt_BR/)                                                                  | 547                 | 154                                      | 393                  | 186                        | [reports/pt-BR.md](/packages/i18n-catalog/archive/v4-human-translations/reports/pt-BR.md) |
| Russian (`ru`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ru/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ru/)                                                                        | 1337                | 322                                      | 1015                 | 284                        | [reports/ru.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ru.md)       |
| Swedish (`sv`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/sv/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/sv/)                                                                        | 938                 | 262                                      | 676                  | 269                        | [reports/sv.md](/packages/i18n-catalog/archive/v4-human-translations/reports/sv.md)       |
| Tamil (`ta`)                 | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/ta/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/ta/)                                                                        | 1337                | 318                                      | 1019                 | 249                        | [reports/ta.md](/packages/i18n-catalog/archive/v4-human-translations/reports/ta.md)       |
| Turkish (`tr`)               | [Hosted Weblate mobile](https://hosted.weblate.org/projects/podverse/podverse-rn/tr/), [Hosted Weblate website](https://hosted.weblate.org/projects/podverse/podverse-web/tr/)                                                                        | 139                 | 37                                       | 102                  | 38                         | [reports/tr.md](/packages/i18n-catalog/archive/v4-human-translations/reports/tr.md)       |

Interlingua (`ia`) had no non-empty v4 human strings at snapshot time. Russian store copy from
[podverse-rn#2216](https://github.com/podverse/podverse-rn/pull/2216) is archived under
`fastlane/android/ru/` and was not written into catalog `overrides/`.

The first exact-English import is recorded in
[#903](https://github.com/podverse/podverse/issues/903). The recovery review is
[#932](https://github.com/podverse/podverse/issues/932).
