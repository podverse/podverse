# Lint follow-ups

Each directory under `.llm/plans/active/` whose name starts with `lint-` is one pull request.
Do not combine two of them.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Use a new branch. Do not continue `llm/org-agent-efficiency`.

The commented blocks in `eslint.config.mjs` match these directories. Uncomment one block per pull request.

Run `npm run lint` from the repo root in **Podverse Root**.

## Directories

- `lint-enable-type-assertions-api-controllers`
- `lint-enable-type-assertions-api-lib`
- `lint-enable-type-assertions-api-tests`
- `lint-enable-type-assertions-management-api`
- `lint-enable-type-assertions-web-lib`
- `lint-enable-type-assertions-web-components`
- `lint-enable-type-assertions-web-utils`
- `lint-enable-type-assertions-web-hooks`
- `lint-enable-type-assertions-web-app`
- `lint-enable-type-assertions-management-web`
- `lint-enable-type-assertions-workers`
- `lint-enable-type-assertions-mobile`
- `lint-enable-type-assertions-mcp`
- `lint-enable-type-assertions-orm`
- `lint-enable-type-assertions-mq`
- `lint-enable-type-assertions-ui`
- `lint-enable-type-assertions-parser`
- `lint-enable-type-assertions-helpers`
- `lint-enable-type-assertions-packages`
- `lint-enable-named-exports`
- `lint-enable-raw-fetch`
- `lint-enable-config-defaults`
- `lint-clean-console-calls`
