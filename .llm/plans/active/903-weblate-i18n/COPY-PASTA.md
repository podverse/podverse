# Copy-Pasta: Podverse NextGen Weblate i18n Rollout (#903)

Operator walkthrough, including Weblate and freeze steps: [OPERATOR-WALKTHROUGH.md](OPERATOR-WALKTHROUGH.md).

Run this set from the **Podverse Root** tab. Always pass `--worktrees`. The runner pauses before every heading after the first so you can review and merge one small PR group at a time.

This set can run at the same time as MetaBoost `160-weblate-i18n`. They are different repos.

Dry-run first:

```bash
node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs 903-weblate-i18n --worktrees --dry-run
```

Then run:

```bash
node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs 903-weblate-i18n --worktrees
```

After each paused group:

1. If a branch was pushed and no pull request exists, open it into `develop`. The runner allows commit and push; it does not allow `gh pr create`.
2. Review and merge the pull request(s) into `develop`. Do not merge from the agent.
3. Pull `develop` in the launch checkout.
4. Start the same runner command again.

## Group 1 — PR 1: Consolidate keys

- [ ] **PR 1: Consolidate duplicate i18n catalog keys**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** chore/i18n-consolidate-keys
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/01-consolidate-keys.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/01-consolidate-keys.md
```
**Operator step after Group 1:** merge the PR 1 pull request into `develop`, pull `develop`, then start the runner again.

## Group 2 — PR 2: Sparse overrides and Weblate tooling

**Runner:** pause

- [ ] **PR 2: Make i18n overrides sparse and Weblate-ready**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-weblate-sparse-overrides
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/02-sparse-overrides-weblate.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/02-sparse-overrides-weblate.md
```
**Operator step after Group 2:** merge the PR 2 pull request into `develop`, pull `develop`. Then do the freeze gate below. When Stage 1 is done, hand control back to the agent and start the runner again.

## Operator freeze gate — Stage 1 of legacy Weblate retirement

This heading has no agent prompt. Complete **Stage 1** of `.llm/plans/active/903-weblate-i18n/27-retire-legacy-weblate.md`:

1. Lock `podverse-rn`, `podverse-web`, and `glossary` on the legacy Hosted Weblate project.
2. Commit (do not Push) so uncommitted Weblate edits flush.
3. Disable push on commit / push on update and project hooks.
4. Post the interim Warning announcement.
5. Re-run `gh pr list --state open` on `podverse-rn` and `podverse-web`. Leave those PRs open.

When those manual steps are done, hand control back to the agent and start the runner again.

## Group 3 — PR 3: Archive v4 translations

**Runner:** pause

- [ ] **PR 3: Archive v4 human translations for NextGen import**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** chore/i18n-v4-translation-archive
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/03-v4-inventory-archive.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/27-retire-legacy-weblate.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/03-v4-inventory-archive.md
```
**Operator step after Group 3:** merge the PR 3 pull request into `develop`, pull `develop`, then start the runner again.

## Group 4 — PR 4: Register 19 locales

**Runner:** pause

- [ ] **PR 4: Register 19 locales with English stub catalogs**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-register-locales
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/04-register-locales.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/04-register-locales.md
```
**Operator step after Group 4:** merge the PR 4 pull request into `develop`, pull `develop`, then start the runner again. The next group runs all 18 locale worktrees in parallel.

## Group 5 — Locale PRs in parallel

**Runner:** pause

- [ ] **Locale PR: Spanish (es)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-es
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/05-locale-es.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/05-locale-es.md
```
- [ ] **Locale PR: French (fr)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-fr
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/06-locale-fr.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/06-locale-fr.md
```
- [ ] **Locale PR: Greek (el-GR)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-el-gr
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/07-locale-el-gr.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/07-locale-el-gr.md
```
- [ ] **Locale PR: Danish (da)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-da
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/08-locale-da.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/08-locale-da.md
```
- [ ] **Locale PR: German (de)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-de
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/09-locale-de.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/09-locale-de.md
```
- [ ] **Locale PR: Interlingua (ia)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-ia
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/10-locale-ia.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/10-locale-ia.md
```
- [ ] **Locale PR: Italian (it)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-it
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/11-locale-it.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/11-locale-it.md
```
- [ ] **Locale PR: Japanese (ja)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-ja
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/12-locale-ja.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/12-locale-ja.md
```
- [ ] **Locale PR: Lithuanian (lt)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-lt
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/13-locale-lt.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/13-locale-lt.md
```
- [ ] **Locale PR: Norwegian Bokmal (nb)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-nb
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/14-locale-nb.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/14-locale-nb.md
```
- [ ] **Locale PR: Dutch (nl)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-nl
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/15-locale-nl.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/15-locale-nl.md
```
- [ ] **Locale PR: Occitan (oc)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-oc
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/16-locale-oc.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/16-locale-oc.md
```
- [ ] **Locale PR: Portuguese (pt)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-pt
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/17-locale-pt.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/17-locale-pt.md
```
- [ ] **Locale PR: Portuguese (Brazil) (pt-BR)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-pt-br
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/18-locale-pt-br.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/18-locale-pt-br.md
```
- [ ] **Locale PR: Russian (ru)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-ru
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/19-locale-ru.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/19-locale-ru.md
```
- [ ] **Locale PR: Swedish (sv)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-sv
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/20-locale-sv.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/20-locale-sv.md
```
- [ ] **Locale PR: Tamil (ta)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-ta
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/21-locale-ta.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/21-locale-ta.md
```
- [ ] **Locale PR: Turkish (tr)**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-locale-tr
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/22-locale-tr.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/22-locale-tr.md
```
**Operator step after Group 5:** open any missing locale pull requests, review them (native speakers can review one language), merge all 18 into `develop`, pull `develop`, then start the runner again.

## Group 6 — PR 23: Migration index

**Runner:** pause

- [ ] **PR 23: Document v4 translation sources and per-language import counts**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium
**Worktree:** docs/i18n-v4-migration-index
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/23-migration-index.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/23-migration-index.md
```
**Operator step after Group 6:** merge the migration-index pull request into `develop`, pull `develop`. Then do the Weblate UI setup below. When the project exists and `WEBLATE_API_TOKEN` is stored, hand control back to the agent and start the runner again.

## Operator Weblate UI setup

This heading has no agent prompt. Follow `.llm/plans/active/903-weblate-i18n/26-setup-weblate-ui.md` through project creation, the 4 components, webhook, and storing `WEBLATE_API_TOKEN`. Do not put the token in chat or in a pasted command.

When those manual steps are done, hand control back to the agent and start the runner again.

## Group 7 — Seed Weblate

**Runner:** pause

- [ ] **Seed Hosted Weblate with AI drafts**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/i18n-weblate-seed
**Git:** push
**Setup:** npm run deps:init
**Setup:** mkdir -p .llm/plans/active/903-weblate-i18n .llm/plans/completed/903-weblate-i18n && cp ../podverse/.llm/plans/active/903-weblate-i18n/24-weblate-seed.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/00-SUMMARY.md .llm/plans/active/903-weblate-i18n/ && cp ../podverse/.llm/plans/active/903-weblate-i18n/26-setup-weblate-ui.md .llm/plans/active/903-weblate-i18n/

```
Read and execute .llm/plans/active/903-weblate-i18n/24-weblate-seed.md
```
**Operator step after Group 7:** smoke-test one human Weblate edit and confirm it opens a PR that only touches `overrides/`. Then complete **Stage 2** of `.llm/plans/active/903-weblate-i18n/27-retire-legacy-weblate.md`. When that is done, hand control back to the agent and start the runner again.

## Group 8 — Close the plan set

**Runner:** pause

- [ ] **Close the 903 Weblate i18n plan set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

```
Read and execute .llm/plans/active/903-weblate-i18n/25-close-plan-set.md
```
**Operator step after Group 8:** run the cumulative checks the close prompt lists. After the merge into `develop`, a short comment and close of #903 are yours to post.
