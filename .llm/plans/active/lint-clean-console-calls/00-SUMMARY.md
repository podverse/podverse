# Clean console.log, console.info, and console.debug

This directory is one pull request. Do not combine it with another directory under `.llm/plans/active/` whose name starts with `lint-`.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Read the branch-naming skill, then use a new branch. Do not continue `llm/org-agent-efficiency`. Do not file a GitHub issue.

`no-console` is already `warn`, and lint uses `--max-warnings 0`, so `console.log`, `console.info`, and `console.debug` already fail in trees ESLint checks. `console.warn` and `console.error` stay allowed. Do not change that allowlist. Do not add a new rule.

Switch the calls below to the repo logger, or to `console.warn` / `console.error` when the call is an intentional diagnostic. This list is a Dec 12, 2026 source scan of `apps/**/src` and `packages/**/src`. Re-scan before editing, and skip a file ESLint does not check.
