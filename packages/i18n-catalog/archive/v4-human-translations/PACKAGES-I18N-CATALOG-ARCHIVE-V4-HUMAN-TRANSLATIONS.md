# v4 human translation archive

This directory is a read-only snapshot of Podverse v4 human translations. NextGen compile,
validate, and status commands ignore `packages/i18n-catalog/archive/`. Locale pull requests read
`locales/<locale>.json` and write `reports/<locale>.md`. They do not edit this snapshot.

Snapshot date: **2026-12-19**. The legacy Hosted Weblate project
[podverse](https://hosted.weblate.org/projects/podverse/) was locked before this inventory.

## Sources

| Source                        | Identifier                                                                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Merged `podverse-rn`          | [`develop` @ `84155643c2a881584874357411d1262ac688fc67`](https://github.com/podverse/podverse-rn/commit/84155643c2a881584874357411d1262ac688fc67)                                                                     |
| Merged `podverse-web`         | [`develop` @ `f6bcbfcd443ec917868467ceb8fbd8c5bd2a09b6`](https://github.com/podverse/podverse-web/commit/f6bcbfcd443ec917868467ceb8fbd8c5bd2a09b6)                                                                    |
| Live Hosted Weblate, mobile   | [podverse/podverse-rn](https://hosted.weblate.org/projects/podverse/podverse-rn/) `/file/` and `/units/`                                                                                                              |
| Live Hosted Weblate, website  | [podverse/podverse-web](https://hosted.weblate.org/projects/podverse/podverse-web/) `/file/` and `/units/`                                                                                                            |
| Live Hosted Weblate, glossary | [podverse/glossary](https://hosted.weblate.org/projects/podverse/glossary/)                                                                                                                                           |
| Open Weblate PR, mobile       | [podverse-rn#2186](https://github.com/podverse/podverse-rn/pull/2186) @ `e78585d5b3481c691394b6c07af8c2217f0602ab`                                                                                                    |
| Open Weblate PR, website      | [podverse-web#1313](https://github.com/podverse/podverse-web/pull/1313) @ `4ebe5a7006439a08e6723ebce564075c34833b06`                                                                                                  |
| Open French completion PR     | [podverse-rn#2222](https://github.com/podverse/podverse-rn/pull/2222) @ `7cd04c50561d9d2cab31b64d587cdcfcf4400f69`                                                                                                    |
| Open Russian Fastlane PR      | [podverse-rn#2216](https://github.com/podverse/podverse-rn/pull/2216) @ `b8d2eb990c5c7db4897281171d1f95f6121e7bd8`                                                                                                    |
| English-only wording PRs      | [podverse-rn#2149](https://github.com/podverse/podverse-rn/pull/2149), [podverse-web#888](https://github.com/podverse/podverse-web/pull/888), [podverse-web#1028](https://github.com/podverse/podverse-web/pull/1028) |

Open legacy pull requests were left open. Other open PRs on those repos at snapshot time did not
change translation files.

## Locale codes

Canonical NextGen codes: `en-US`, `el-GR`, `es`, `fr`, `da`, `de`, `ia`, `it`, `ja`, `lt`, `nb`,
`nl`, `oc`, `pt`, `pt-BR`, `ru`, `sv`, `ta`, `tr`.

Legacy aliases: `el` → `el-GR`, `nb` / `nb_NO` / `nb-NO` → `nb`, `pt_BR` → `pt-BR`.

## Three-way diff rules

Each key is compared with merged `develop`, never by letting one whole file overwrite another.

1. If only one source changed or added a key relative to `develop`, that value is kept and cited.
2. If live Hosted Weblate and an open human PR changed the same key differently, both variants are
   stored in `variants[]`. A non-fuzzy string wins over a fuzzy string. When both are non-fuzzy,
   live Weblate is the provisional primary value and the locale PR chooses the phrasing.
3. Live Hosted Weblate wins over the Weblate PR head (`#2186`, `#1313`) for Weblate-originated
   changes.
4. Fuzzy Weblate strings stay in this archive until a reviewer confirms them. They are not
   auto-promoted into NextGen `overrides/`.

English-only PRs `#2149`, `#888`, and `#1028` are stored on `locales/en-US.json` as reference
wording. They are not non-English overrides.

Personal email addresses found in `_translatorsField` or translation text are replaced with
`[redacted-email]`. The public project contact `contact@podverse.fm` is unchanged.

## Files

- `locales/<locale>.json` — per-string provenance (`source`, `sourceUrl`, `weblateState`,
  `legacyKey`, `englishSource`, `value`, optional `variants[]`)
- `glossary.json` — v4 glossary terms and available translations
- `fastlane/android/ru/` — Russian store copy from `podverse-rn#2216`
- `reports/<locale>.md` — translator review record written by each locale PR via
  `packages/i18n-catalog/scripts/v4/import-locale.ts`. Each row records the mapper match,
  the import decision, and the skip reason when a string stays in the archive.

## Per-locale counts

Counts are archived human strings after the merge. Confirmed means `weblateState` is
`translated`. Fuzzy is Weblate `fuzzy`. PR is a winning open-PR string. Conflicts have more than
one variant.

| Locale | Total | Confirmed | Fuzzy |  PR | Conflicts |
| ------ | ----: | --------: | ----: | --: | --------: |
| el-GR  |   183 |       169 |    14 |   0 |         0 |
| es     |  1337 |      1337 |     0 |   0 |         0 |
| fr     |  1299 |      1061 |   156 |  82 |        40 |
| da     |    81 |        77 |     4 |   0 |         0 |
| de     |  1336 |      1336 |     0 |   0 |         0 |
| ia     |     0 |         0 |     0 |   0 |         0 |
| it     |   326 |       311 |    15 |   0 |         0 |
| ja     |    81 |        81 |     0 |   0 |         0 |
| lt     |   771 |       289 |   482 |   0 |         0 |
| nb     |  1307 |      1104 |   203 |   0 |         0 |
| nl     |   648 |       617 |    31 |   0 |         0 |
| oc     |   236 |       234 |     2 |   0 |         0 |
| pt     |   629 |       603 |    26 |   0 |         0 |
| pt-BR  |   547 |       519 |    28 |   0 |         0 |
| ru     |  1337 |      1337 |     0 |   0 |         0 |
| sv     |   938 |       922 |    16 |   0 |         0 |
| ta     |  1337 |      1337 |     0 |   0 |         0 |
| tr     |   139 |       110 |    29 |   0 |         0 |

Interlingua (`ia`) had no non-empty human strings on merged `develop` or live Weblate at snapshot
time.
