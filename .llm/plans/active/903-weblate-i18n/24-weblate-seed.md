# 24 — Seed Hosted Weblate with AI Drafts

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

After the operator has created the new Hosted Weblate project and stored `WEBLATE_API_TOKEN`, seed every `originals/<locale>.json` as yellow `Needs editing` drafts without overwriting human translations.

## Prerequisites

- The migration-index PR is merged into `develop`.
- The operator finished [26-setup-weblate-ui.md](26-setup-weblate-ui.md) through project creation, component setup, and adding `WEBLATE_API_TOKEN` to the environment or GitHub Actions secrets.
- If the token is missing, stop this turn and report blocked. Do not invent a token.

## Branch and PR

- This prompt does not open a product PR unless the seed script or workflow needs a fix.
- If a code fix is required, use worktree branch `feature/i18n-weblate-seed`, commit with `#903`, and push. Do not merge.

## Step-by-Step

1. Run `./org-shared/llm/scripts/check-submodule.sh` first. Stop if it fails.
2. Confirm `WEBLATE_API_TOKEN` is set in the environment. If it is unset, stop and report blocked.
3. Run `npm run i18n:weblate:seed -- --dry-run`, then `npm run i18n:weblate:seed` with `method=fuzzy` and `conflicts=ignore`.
4. Confirm human-verified override strings were not overwritten and that Weblate did not open a PR for yellow drafts.
5. If the seed script or workflow is wrong, fix it on `feature/i18n-weblate-seed` and push.

## Plan Lifecycle

When this prompt finishes, move this file to `.llm/plans/completed/903-weblate-i18n/24-weblate-seed.md`. Leave remaining files in `active/`.
