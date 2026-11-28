# Podverse conventions

Contributor rules live in [AGENTS.md](/AGENTS.md). This page points at the task page for each topic.

- TypeScript, logging, and environment variables: [AGENTS.md](/AGENTS.md). Config reads
  `process.env` with no fallback. Per-app variable lists are each app's `ENV.md`.
- Import order is enforced by ESLint (`simple-import-sort`). `npm run lint:fix` from the
  monorepo root rewrites it.
- GitHub labels: [GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md).
- Issue templates: `.github/ISSUE_TEMPLATE/`. Question uses the `question` label.
- Local env setup: [QUICKSTART](/docs/QUICKSTART.md) and
  [LOCAL-ENV-OVERRIDES](/docs/development/env/LOCAL-ENV-OVERRIDES.md).
