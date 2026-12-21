# Podverse NextGen Weblate i18n Rollout (#903)

Issue: [#903 — Connect NextGen catalogs to Hosted Weblate overrides and preserve v4 human translations](https://github.com/podverse/podverse/issues/903)

This plan set lands as **small pull requests**. Structural PRs run one at a time. After the shared locale registration PR, the 18 language PRs run in parallel, each in its own worktree. The operator stores `WEBLATE_API_TOKEN` as a GitHub Actions secret, connects GitHub, runs the configure and seed scripts in a terminal, and smoke-tests Weblate. Those scripts prompt for the token. Agent steps run on Cursor Grok 4.7.

See [OPERATOR-WALKTHROUGH.md](OPERATOR-WALKTHROUGH.md) for the operator command-line walkthrough, [00-EXECUTION-ORDER.md](00-EXECUTION-ORDER.md) for sequence, and [COPY-PASTA.md](COPY-PASTA.md) for the runner prompts.

## Locked Decisions

1. **Keep the three-tier catalog layout** in `packages/i18n-catalog/` (`originals/` -> `overrides/` -> `compiled/`) across the four layers (`shared`, `consumer`, `management`, `mobile`).
2. **Hard safety boundary (AI vs human):** agents write `originals/` only; humans write `overrides/` only; non-empty overrides win at compile time.
3. **Human-verification tracking:** `en-US` is the baseline; a key in sparse `overrides/<locale>.json` is human-verified; a missing key is an AI draft needing review. `npm run i18n:status` reports the counts.
4. **Weblate UX:** keep the existing Hosted Weblate project `podverse`, add 4 catalog components for `podverse/podverse` on `develop`, leave the locked v4 components in place, `Skip translations marked as needing editing`, seed `originals/` as yellow `Needs editing` with `conflicts=ignore`. The operator runs `npm run i18n:weblate:configure` and `npm run i18n:weblate:seed`. Those scripts prompt for the token. The operator never pastes the token into chat or a command. Stay on the current Libre plan.
5. **Parallel locale isolation:** PR 4 registers all 19 locales and writes English stubs. Each locale PR (`05`–`22`) edits only that locale's files and its own provenance report. PR 23 fills the shared migration index after those PRs merge.
6. **Canonical 19-locale set:** `en-US`, `el-GR`, `es`, `fr`, `da`, `de`, `ia`, `it`, `ja`, `lt`, `nb`, `nl`, `oc`, `pt`, `pt-BR`, `ru`, `sv`, `ta`, `tr`.
7. **Legacy v4 preservation:** do not close, merge, or rewrite open legacy PRs. Snapshot uses live Weblate `/file/` + `/units/`, 3-way diffs against `develop`, and the latest unmerged PR heads.
8. **GitHub issue:** this whole set uses [#903](https://github.com/podverse/podverse/issues/903). Do not open a second issue for a locale PR.
9. **Documentation for posterity:** PR 3 writes the archive and scaffolds `docs/localization/V4-TRANSLATION-MIGRATION.md`; each locale PR writes `reports/<locale>.md`; PR 23 fills the public index.
10. **Legal agreements are AI-translated, not Weblate overrides:** Terms of Service, the Taste Profile agreement, and the Value for Value / boosts agreement are versioned acceptance documents on `GET /legal/*`. Locale PRs may AI-translate those markdown files. They are not catalog `overrides/`, and Weblate must not offer them for human override. Existing `en-US`, `es`, `fr`, and `el-GR` legal files stay.

## Pull Request Map

| Order | Plan file | Branch | Scope |
| --- | --- | --- | --- |
| 1 | `01-consolidate-keys.md` | `chore/i18n-consolidate-keys` | Consolidate duplicate keys |
| 2 | `02-sparse-overrides-weblate.md` | `feature/i18n-weblate-sparse-overrides` | Sparse overrides, status, seed script, date formatting |
| 3 | `03-v4-inventory-archive.md` | `chore/i18n-v4-translation-archive` | Read-only v4 snapshot |
| 4 | `04-register-locales.md` | `feature/i18n-register-locales` | Register 19 locales with English stubs |
| 5–22 | `05-locale-*.md` … `22-locale-tr.md` | `feature/i18n-locale-<code>` | One language per PR, parallel |
| 23 | `23-migration-index.md` | `docs/i18n-v4-migration-index` | Fill the public migration index |
| 24 | `26-configure-weblate-api.md` | none unless a fix is needed | Operator runs the Weblate configure script |
| 25 | `24-weblate-seed.md` | none unless a fix is needed | Operator runs the Weblate seed script |
| 26 | `25-close-plan-set.md` | none | Archive the plan set |

### Operator Runbooks (no PR)

- [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md)

## Related Repo (Separate Issue)

MetaBoost uses [podverse/metaboost#160](https://github.com/podverse/metaboost/issues/160) and `../metaboost/.llm/plans/active/160-weblate-i18n/`. The two repos can run at the same time. Keep MetaBoost work out of these Podverse PRs.
