# Lint follow-ups

Each directory under `.llm/plans/active/` whose name starts with `lint-` is one pull request.
Do not combine two of them.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Use a new branch. Do not continue `llm/org-agent-efficiency`.

The commented blocks in `eslint.config.mjs` match these directories. Uncomment one block per pull request.

Run `npm run lint` from the repo root in **Podverse Root**.

## Directories

