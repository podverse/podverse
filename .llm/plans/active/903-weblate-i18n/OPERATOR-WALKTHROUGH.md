# Operator walkthrough: Podverse NextGen Weblate i18n (#903)

Follow this file from top to bottom. Agent groups run from the command line. When a step is marked **Operator only**, stop the runner, do that step yourself, then start the runner again.

Issue: [#903](https://github.com/podverse/podverse/issues/903)

## New Grok Build window

Open a **new** Grok Build window. Add **only** this folder:

`/Users/mitcheldowney/repos/pv/podverse`

Do not add MetaBoost, org-shared, worktree folders, or this current multi-repo window. The `org-shared` submodule is already inside Podverse. The plan-runner command uses the sibling checkout at `../org-shared` on disk; that sibling does not need to be in the workspace.

Keep this launch checkout on `develop`. Do not add the runner's worktree folders to the workspace. The runner creates them beside this repo and works inside them.

Worktrees stay in this plan because the command-line runner is allowed to commit and push only on a worktree branch. Sequential groups still stack: merge one group, pull `develop`, then start the next group. Locale groups use one worktree per language so those PRs can run together.

MetaBoost `#160` is a separate window with only the MetaBoost folder. The two repos can run at the same time.

## Before you start

In the **Podverse Root** tab, from the Podverse repo root:

```bash
eval "$(direnv export zsh)" && node --version
./org-shared/llm/scripts/check-submodule.sh
git checkout develop
git pull --ff-only
git status
```

`develop` must be clean except for the untracked plan directory `.llm/plans/active/903-weblate-i18n/`. Leave that directory in this launch checkout. The runner copies the needed plan files into each worktree.

Dry-run:

```bash
node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs 903-weblate-i18n --worktrees --dry-run
```

Confirm every prompt is Cursor Grok 4.7 and `fast=false`. Then start Group 1:

```bash
node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs 903-weblate-i18n --worktrees
```

The first run starts Group 1. Every later group is paused until you start the same command again.

## After every agent group

The runner can commit and push. It cannot open the pull request. After a group finishes:

1. Open any missing pull request into `develop`.
2. Review it. Do not merge from the agent.
3. Merge it into `develop`.
4. Pull `develop` in this launch checkout.
5. Start the runner again, unless the next step is **Operator only**.

Pull `develop`:

```bash
git checkout develop
git pull --ff-only
```

If a run stops with `RUNNER-STATUS: BLOCKED`, read the reason, fix it, and run the same command again. Do not skip ahead.

---

## Group 1 — Consolidate keys

Start the runner. It runs `01-consolidate-keys.md` on worktree branch `chore/i18n-consolidate-keys`.

If the pull request is not open yet:

```bash
gh pr create --base develop --head chore/i18n-consolidate-keys --title "Consolidate duplicate i18n catalog keys (#903)" --body "Issue #903. Consolidate context-safe duplicate catalog keys."
```

Review and merge that pull request. Pull `develop`. Start the runner again.

---

## Group 2 — Sparse overrides and Weblate tooling

The runner runs `02-sparse-overrides-weblate.md` on `feature/i18n-weblate-sparse-overrides`.

```bash
gh pr create --base develop --head feature/i18n-weblate-sparse-overrides --title "Make i18n overrides sparse and Weblate-ready (#903)" --body "Issue #903. Sparse human-verified overrides, status, seed script, and date formatting."
```

Review and merge. Pull `develop`. Then do the freeze gate below. Do not start Group 3 until Stage 1 is done.

---

## Operator only — Stage 1: freeze legacy Hosted Weblate

Do this yourself. The agent does not click Weblate.

Hard rules:

- Do not reuse `https://hosted.weblate.org/projects/podverse/` as the NextGen source of truth.
- Do not merge, close, or rewrite these open legacy pull requests:
  - `podverse/podverse-rn#2186`
  - `podverse/podverse-web#1313`
  - `podverse/podverse-rn#2222`
  - `podverse/podverse-rn#2216`
  - `podverse/podverse-rn#2149`
  - `podverse/podverse-web#888`

1. Open `https://hosted.weblate.org/projects/podverse/`.
2. Lock every component and flush pending commits locally:
   - **Podverse Mobile App** (`podverse-rn`) → **Manage** → **Repository maintenance** → **Lock**, then **Commit**. Do **not** click **Push**.
   - **Podverse Website** (`podverse-web`) → **Manage** → **Repository maintenance** → **Lock**, then **Commit**. Do **not** click **Push**.
   - **Glossary Podverse** (`glossary`) → **Manage** → **Repository maintenance** → **Lock**.
3. Disable pushes and webhooks:
   - On `podverse-rn` and `podverse-web` → **Manage** → **Settings** → **Version control**: turn off **Push on commit** and **Push on update**.
   - On the legacy `podverse` project → **Manage** → **Settings** → **Workflow**: turn off **Enable hooks**.
4. Post an interim **Warning** announcement on `https://hosted.weblate.org/projects/podverse/` → **Manage** → **Post announcement**:

   > Podverse is migrating translations to Podverse NextGen. This legacy project is now locked so no new work is lost during the migration. Every existing human translation is being preserved and carried over. A link to the new Podverse NextGen Weblate project and a full per-language migration log will be posted here as soon as it opens.

5. Re-check open translation pull requests and leave them open:

```bash
gh pr list --repo podverse/podverse-rn --state open
gh pr list --repo podverse/podverse-web --state open
```

When Stage 1 is done, hand control back: start the runner again.

---

## Group 3 — Archive v4 translations

The runner runs `03-v4-inventory-archive.md` on `chore/i18n-v4-translation-archive`.

```bash
gh pr create --base develop --head chore/i18n-v4-translation-archive --title "Archive v4 human translations for NextGen import (#903)" --body "Issue #903. Read-only v4 snapshot, archive, and migration-index scaffold."
```

Review and merge. Pull `develop`. Start the runner again.

---

## Group 4 — Register 19 locales

The runner runs `04-register-locales.md` on `feature/i18n-register-locales`. This PR adds English stubs so the locale PRs can run in parallel.

```bash
gh pr create --base develop --head feature/i18n-register-locales --title "Register 19 locales with English stub catalogs (#903)" --body "Issue #903. Register the 19-locale set and English stubs."
```

Review and merge. Pull `develop`. Start the runner again. Group 5 starts 18 locale worktrees at once. That is expected, and it will take a while.

---

## Group 5 — Locale PRs in parallel

The runner runs `05-locale-es.md` through `22-locale-tr.md`, each on its own branch. After it finishes, open any missing pull requests:

```bash
gh pr create --base develop --head feature/i18n-locale-es --title "Import v4 human Spanish (es) translations into overrides (#903)" --body "Issue #903. Spanish v4 human overrides and provenance report."
gh pr create --base develop --head feature/i18n-locale-fr --title "Import v4 human French (fr) translations into overrides (#903)" --body "Issue #903. French v4 human overrides and provenance report."
gh pr create --base develop --head feature/i18n-locale-el-gr --title "Import v4 human Greek (el-GR) translations into overrides (#903)" --body "Issue #903. Greek v4 human overrides and provenance report."
gh pr create --base develop --head feature/i18n-locale-da --title "Translate Danish (da) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Danish catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-de --title "Translate German (de) catalogs and preserved v4 overrides (#903)" --body "Issue #903. German catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-ia --title "Translate Interlingua (ia) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Interlingua catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-it --title "Translate Italian (it) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Italian catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-ja --title "Translate Japanese (ja) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Japanese catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-lt --title "Translate Lithuanian (lt) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Lithuanian catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-nb --title "Translate Norwegian Bokmal (nb) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Norwegian Bokmal catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-nl --title "Translate Dutch (nl) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Dutch catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-oc --title "Translate Occitan (oc) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Occitan catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-pt --title "Translate Portuguese (pt) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Portuguese catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-pt-br --title "Translate Portuguese (Brazil) (pt-BR) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Brazilian Portuguese catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-ru --title "Translate Russian (ru) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Russian catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-sv --title "Translate Swedish (sv) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Swedish catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-ta --title "Translate Tamil (ta) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Tamil catalogs, legal copy, and v4 overrides."
gh pr create --base develop --head feature/i18n-locale-tr --title "Translate Turkish (tr) catalogs and preserved v4 overrides (#903)" --body "Issue #903. Turkish catalogs, legal copy, and v4 overrides."
```

Review each language on its own. Native speakers can review one pull request. Merge all 18 into `develop`. If a later merge conflicts, rebase that locale branch onto `develop` and merge again. Pull `develop`. Start the runner again.

---

## Group 6 — Migration index

The runner runs `23-migration-index.md` on `docs/i18n-v4-migration-index`.

```bash
gh pr create --base develop --head docs/i18n-v4-migration-index --title "Document v4 translation sources and per-language import counts (#903)" --body "Issue #903. Fill the public v4 translation migration index."
```

Review and merge. Pull `develop`. Then do the Weblate UI setup below. Do not start Group 7 until the project exists and `WEBLATE_API_TOKEN` is stored.

---

## Operator only — Hosted Weblate UI setup

Do this yourself. Wait until Group 6 is merged so Weblate opens with all 19 locales and the migration index.

You need to be logged into `https://hosted.weblate.org/` as a maintainer of the Podverse Hosted Weblate workspace.

This setup uses **1 GitHub repo** (`podverse/podverse`, branch `develop`), **1 new project**, and **4 components**. Do not reuse the legacy `podverse` project.

| Component | Base file (read-only) | File mask (Weblate edits) |
| --- | --- | --- |
| `shared` | `packages/i18n-catalog/shared/originals/en-US.json` | `packages/i18n-catalog/shared/overrides/*.json` |
| `consumer` | `packages/i18n-catalog/consumer/originals/en-US.json` | `packages/i18n-catalog/consumer/overrides/*.json` |
| `management` | `packages/i18n-catalog/management/originals/en-US.json` | `packages/i18n-catalog/management/overrides/*.json` |
| `mobile` | `packages/i18n-catalog/mobile/originals/en-US.json` | `packages/i18n-catalog/mobile/overrides/*.json` |

Do not point Weblate at `originals/*.json` except the `en-US` base file. Do not point it at `compiled/`.

### Create the project

1. Click **+** → **Add new translation project**.
2. **Project name:** `Podverse NextGen`
3. **URL slug:** `podverse-nextgen`
4. **Project website:** `https://podverse.fm`
5. **Translation instructions:** say that v4 human translations were preserved (link `https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md`); yellow **Needs editing** strings are AI drafts; confirming or editing a yellow string marks it human-verified and writes it to `overrides/`; keep `{placeholders}` and XML tags intact.
6. Click **Save**.

### Project settings

Open `https://hosted.weblate.org/projects/podverse-nextgen/` → **Manage** → **Settings**:

1. **Enable reviews:** Off
2. **Translation quality filter:** `Skip translations marked as needing editing`
3. **Adding new translation:** Contact maintainers
4. **Language code style:** BCP style using hyphen as a separator
5. **Enable hooks:** On
6. **Translation license:** `AGPL-3.0-or-later`
7. Click **Save**.

### Component 1 — shared

1. **+** → **Add new translation component** → **From version control** (or GitHub).
2. **Component name:** `Shared` · **URL slug:** `shared`
3. **Version control system:** GitHub Pull Request
4. **Source code repository:** `https://github.com/podverse/podverse.git`
5. **Repository branch:** `develop`
6. **File format:** JSON nested structure file
7. **Monolingual base language file:** `packages/i18n-catalog/shared/originals/en-US.json`
8. **File mask:** `packages/i18n-catalog/shared/overrides/*.json`
9. **Edit base file:** Off · **Manage strings:** Off · **Template for new translations:** Empty
10. Save, then **Shared** → **Manage** → **Settings**:
    - Merge style: Rebase
    - Push on commit: On
    - Push on update: Off
    - Allow translation propagation: Off
    - Enable suggestions: On
    - Translation flags: `icu-message-format, icu-flags:xml`
11. **Manage** → **Add-ons** → install **Remove blank strings**.

### Components 2–4

For each of `consumer`, `management`, and `mobile`, add a component whose **Source code repository** is `weblate://podverse-nextgen/shared`. Use the base file and file mask from the table. Copy the same Off/Empty/flags/add-on settings as `shared`. Propagation stays Off.

### Token and webhook

1. Confirm the GitHub webhook `https://hosted.weblate.org/hooks/github/` is active on `podverse/podverse` for `push` events.
2. Optional: upload `packages/i18n-catalog/archive/v4-human-translations/glossary.json` into the project's Glossary component.
3. Open `https://hosted.weblate.org/accounts/profile/#api` and copy the API token into the GitHub Actions secret `WEBLATE_API_TOKEN` on `podverse/podverse`. Do not paste the token in chat, in this file, or in a command.

When the project exists and the secret is stored, hand control back: start the runner again.

---

## Group 7 — Seed Weblate

The runner runs `24-weblate-seed.md`. If `WEBLATE_API_TOKEN` is missing from the environment, the agent stops. Set the token with the repo secret script or secret card. Do not put it on a command you paste.

After seeding, check Weblate yourself:

- Preserved v4 human strings are green **Translated** and were not overwritten.
- Unreviewed AI strings are yellow **Needs editing**.
- Weblate did not open a pull request for yellow drafts.

Then smoke-test one human edit:

1. Pick one yellow string, uncheck **Needs editing** or edit it, and **Save**.
2. **Manage** → **Repository maintenance** → **Commit** and **Push**.
3. Confirm Weblate opens a pull request into `develop` that changes only `packages/i18n-catalog/<layer>/overrides/<locale>.json` and that `i18n.yml` passes.

Then do Stage 2 below. Do not start Group 8 until Stage 2 is done.

---

## Operator only — Stage 2: retire legacy Hosted Weblate

Do this yourself, after the new project is live, seeded, and smoke-tested.

1. On `https://hosted.weblate.org/projects/podverse/`, delete the interim announcement and post a permanent **Warning**:

   > **Retired — please translate Podverse NextGen instead:** Podverse v4 translations are retired and locked. Every human translation from v4 has been preserved and carried into Podverse NextGen. You can verify your language's imported strings and sources at `https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md`, and continue translating at `https://hosted.weblate.org/projects/podverse-nextgen/`.

2. Put that same banner and both links at the top of the legacy project's **Translation instructions**.
3. Announce the handoff in the Podverse Matrix space with the new project link and the migration-index link.
4. Leave the legacy open GitHub pull requests untouched.
5. Leave the legacy project locked. Do not delete it.

When Stage 2 is done, hand control back: start the runner again.

---

## Group 8 — Close the plan set

The runner runs `25-close-plan-set.md` in this launch checkout. It archives the remaining plan files.

Then run the cumulative checks from the **Podverse Root** tab:

```bash
npm run test:e2e:api
make e2e_test_web_report_spec SPEC=e2e/settings-preferred-media-type.spec.ts
make e2e_test_management_web_report_spec SPEC=e2e/settings-page.spec.ts
npm run mobile:e2e:test -- locale-switch-home-smoke
```

After the work is on `develop`, a short comment and close of #903 are yours to post.

## If you need to resume

Start the same runner command. Ticked checkboxes in `COPY-PASTA.md` are skipped. Do not tick them by hand unless a group already finished outside the runner.
