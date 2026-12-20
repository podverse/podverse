# Podverse NextGen Weblate i18n Rollout (#903)

Issue: [#903 — Connect NextGen catalogs to Hosted Weblate overrides and preserve v4 human translations](https://github.com/podverse/podverse/issues/903)

This plan set lands as **small pull requests**. Structural PRs run one at a time. After the shared locale registration PR, the 18 language PRs run in parallel, each in its own worktree. Operator Weblate steps stay with the operator; agent steps after those handoffs run on Cursor Grok 4.7.

See [OPERATOR-WALKTHROUGH.md](OPERATOR-WALKTHROUGH.md) for the operator command-line walkthrough, [00-EXECUTION-ORDER.md](00-EXECUTION-ORDER.md) for sequence, and [COPY-PASTA.md](COPY-PASTA.md) for the runner prompts.

## Locked Decisions

1. **Keep the three-tier catalog layout** in `packages/i18n-catalog/` (`originals/` -> `overrides/` -> `compiled/`) across the four layers (`shared`, `consumer`, `management`, `mobile`).
2. **Hard safety boundary (AI vs human):** agents write `originals/` only; humans write `overrides/` only; non-empty overrides win at compile time.
3. **Human-verification tracking:** `en-US` is the baseline; a key in sparse `overrides/<locale>.json` is human-verified; a missing key is an AI draft needing review. `npm run i18n:status` reports the counts.
4. **Weblate UX:** new Hosted Weblate project for `podverse/podverse` on `develop`, 4 components, `Skip translations marked as needing editing`, seed `originals/` as yellow `Needs editing` with `conflicts=ignore`.
5. **Parallel locale isolation:** PR 4 registers all 19 locales and writes English stubs. Each locale PR (`05`–`22`) edits only that locale's files and its own provenance report. PR 23 fills the shared migration index after those PRs merge.
6. **Canonical 19-locale set:** `en-US`, `el-GR`, `es`, `fr`, `da`, `de`, `ia`, `it`, `ja`, `lt`, `nb`, `nl`, `oc`, `pt`, `pt-BR`, `ru`, `sv`, `ta`, `tr`.
7. **Legacy v4 preservation:** do not close, merge, or rewrite open legacy PRs. Snapshot uses live Weblate `/file/` + `/units/`, 3-way diffs against `develop`, and the latest unmerged PR heads.
8. **GitHub issue:** this whole set uses [#903](https://github.com/podverse/podverse/issues/903). Do not open a second issue for a locale PR.
9. **Documentation for posterity:** PR 3 writes the archive and scaffolds `docs/localization/V4-TRANSLATION-MIGRATION.md`; each locale PR writes `reports/<locale>.md`; PR 23 fills the public index.

## Pull Request Map

| Order | Plan file | Branch | Scope |
| --- | --- | --- | --- |
| 1 | `01-consolidate-keys.md` | `chore/i18n-consolidate-keys` | Consolidate duplicate keys |
| 2 | `02-sparse-overrides-weblate.md` | `feature/i18n-weblate-sparse-overrides` | Sparse overrides, status, seed script, date formatting |
| 3 | `03-v4-inventory-archive.md` | `chore/i18n-v4-translation-archive` | Read-only v4 snapshot |
| 4 | `04-register-locales.md` | `feature/i18n-register-locales` | Register 19 locales with English stubs |
| 5–22 | `05-locale-*.md` … `22-locale-tr.md` | `feature/i18n-locale-<code>` | One language per PR, parallel |
| 23 | `23-migration-index.md` | `docs/i18n-v4-migration-index` | Fill the public migration index |
| 24 | `24-weblate-seed.md` | none unless a fix is needed | Seed Weblate after operator setup |
| 25 | `25-close-plan-set.md` | none | Archive the plan set |

### Operator Runbooks (no PR)

- [26-setup-weblate-ui.md](26-setup-weblate-ui.md)
- [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md)

## Related Repo (Separate Issue)

MetaBoost uses [podverse/metaboost#160](https://github.com/podverse/metaboost/issues/160) and `../metaboost/.llm/plans/active/160-weblate-i18n/`. The two repos can run at the same time. Keep MetaBoost work out of these Podverse PRs.
