# Execution Order

Run the command-line set from the Podverse root with `--worktrees`. Each heading is one group. The runner pauses before every heading after the first. After a group finishes, the operator opens any missing pull requests, reviews, merges into `develop`, pulls `develop`, and starts the runner again.

## Group 1 — PR 1: Consolidate keys

1. [01-consolidate-keys.md](01-consolidate-keys.md) (`chore/i18n-consolidate-keys`)
   - Operator merges PR 1.

## Group 2 — PR 2: Sparse overrides and Weblate tooling

2. [02-sparse-overrides-weblate.md](02-sparse-overrides-weblate.md) (`feature/i18n-weblate-sparse-overrides`)
   - Operator merges PR 2.

## Operator freeze gate

3. Follow **Stage 1** of [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md). Then hand control back to the agent.

## Group 3 — PR 3: Archive v4 translations

4. [03-v4-inventory-archive.md](03-v4-inventory-archive.md) (`chore/i18n-v4-translation-archive`)
   - Operator merges PR 3.

## Group 4 — PR 4: Register 19 locales

5. [04-register-locales.md](04-register-locales.md) (`feature/i18n-register-locales`)
   - Operator merges PR 4. This is what makes the locale PRs independent.

## Group 5 — Locale PRs in parallel (18 worktrees)

6. [05-locale-es.md](05-locale-es.md) through [22-locale-tr.md](22-locale-tr.md)
   - Each language is its own worktree and pull request.
   - Operator reviews and merges all 18 PRs. Rebase a locale branch if `develop` moved.

## Group 6 — PR 23: Migration index

7. [23-migration-index.md](23-migration-index.md) (`docs/i18n-v4-migration-index`)
   - Operator merges PR 23.

## Operator Weblate token and GitHub

8. Store `WEBLATE_API_TOKEN` with `gh secret set`. Connect Hosted Weblate to `podverse/podverse` if needed, and confirm the GitHub webhook. Do not paste the token.

## Operator configure Weblate

9. [26-configure-weblate-api.md](26-configure-weblate-api.md)
   - Operator runs `npm run i18n:weblate:configure`. The script prompts for the token.

## Operator seed Weblate

10. [24-weblate-seed.md](24-weblate-seed.md)
    - Operator runs `npm run i18n:weblate:seed`. The script prompts for the token.
    - Operator smoke-tests one human edit in Weblate.

## Operator retirement

11. Follow **Stage 2** of [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md). Then hand control back to the agent.

## Group 9 — Close

12. [25-close-plan-set.md](25-close-plan-set.md)
