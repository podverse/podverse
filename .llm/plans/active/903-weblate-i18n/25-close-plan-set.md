# 25 — Close the Plan Set

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

Archive the remaining plan files after the operator has finished Hosted Weblate setup, seeding, and legacy Weblate retirement.

## Prerequisites

- Locale PRs, the migration-index PR, Weblate UI setup, seed, and Stage 2 of legacy retirement are done.
- This prompt does not change product code.

## Step-by-Step

1. Move `25-close-plan-set.md`, `00-SUMMARY.md`, `00-EXECUTION-ORDER.md`, `26-setup-weblate-ui.md`, `27-retire-legacy-weblate.md`, `OPERATOR-WALKTHROUGH.md`, and `COPY-PASTA.md` from `.llm/plans/active/903-weblate-i18n/` to `.llm/plans/completed/903-weblate-i18n/`.
2. Remove the now-empty `.llm/plans/active/903-weblate-i18n/` directory.
3. End the final response with the cumulative operator verification block (API integration, web E2E, mobile Maestro).

## Plan Lifecycle

This is the last prompt. After the files move, the set lives only under `.llm/plans/completed/903-weblate-i18n/`.
