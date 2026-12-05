# 06: Import llm-guidance into `org-shared/llm/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`. Start only after plans 02, 03, and 05
are committed, including any edits they made in `PV_ROOT/llm-guidance`. Those edits have to be
in the history this plan imports.

## Checkout

org-shared is a trunk repo. Edit it only when `git status --short` is empty and the branch is
`main`. If not, stop. Do not create a branch, do not use a worktree, and do not open a pull
request. Do not edit Podverse or MetaBoost.

## Goal

The shared rules, skills, prompts, and scripts live at `org-shared/llm/` with their history.
Podverse and MetaBoost keep mounting `llm-guidance`. This plan does not change either monorepo,
and it does not archive `llm-guidance`. The consumer swap is `org-shared-later` plan 01, and it
waits for the Podverse Renovate queue.

## Today

- `PV_ROOT/llm-guidance`: `MARKER`, `README.md`, `link-into-consumer.sh`, `rules/` (about 40),
  `skills/` (about 24), `prompts/`, `hooks/`, `scripts/remove-worktree.sh`, `test/`.
- Consumers: podverse and metaboost only. `.gitmodules` has `path = llm-guidance`,
  `url = ../llm-guidance.git`, `branch = main`. Each has 62 committed symlinks under
  `.cursor/rules`, `.cursor/skills`, `.cursor/prompts` that point at `../../llm-guidance/...`.
  Leave those in place.

## Part A: history import (stop for the operator)

Write `scripts/migrate/import-repo-history.sh <source-git-url> <subdir>` in org-shared:

1. Clone the source into a temp directory.
2. `git filter-repo --to-subdirectory-filter <subdir>` there. Exit with install instructions if
   `git-filter-repo` is missing, and add it to the flake.
3. In org-shared, fetch the rewritten history and
   `git merge --allow-unrelated-histories --no-edit` it.
4. Remove the temp directory.

Check that the tree is clean first, and refuse if `<subdir>` already exists. Plan 07 reuses the
script.

Then stop this turn. Tell the operator to run it and reply when it is done:

```bash
./scripts/migrate/import-repo-history.sh git@github.com:podverse/llm-guidance.git llm
```

## Part B: edits in org-shared (after the operator replies)

- `llm/link-into-consumer.sh`: works when the store is `org-shared/llm` inside a consumer's
  `org-shared/` submodule, and when the consumer is org-shared itself. Prune stale links whose
  target contains `llm-guidance` or the store path. Update `llm/test/link-into-consumer.sh` for
  both layouts and run it.
- `llm/test/remove-worktree.sh`: run it, fix any path it assumes.
- `llm/MARKER` stays. Its content can stay `llm-guidance`, or become `org-shared`. If you change
  it, update every load rule under `llm/` that reads it. Do not edit the consumer load rules.
  Those change in `org-shared-later` plan 01.
- In every file under `llm/`, change submodule paths: `llm-guidance/` becomes `org-shared/`, the
  MARKER path becomes `org-shared/llm/MARKER`, and `../llm-guidance/scripts/remove-worktree.sh`
  becomes `../org-shared/llm/scripts/remove-worktree.sh`. Trunk-repo lists drop llm-guidance
  (org-shared is already listed).
- `org-shared/.cursor/rules`: replace the copied rule files with links. Run
  `./llm/link-into-consumer.sh` from the org-shared root. Add a repo-only load rule only if it
  is needed.
- `.vscode/terminals.json`: drop the LLM Guidance tab; the Org Shared tab covers it.
  `org.code-workspace`: drop the llm-guidance folder.
- `llm/README.md` becomes the guidance section's README. The root README links it.

## Do not

- Do not edit Podverse or MetaBoost.
- Do not change `.gitmodules` in either monorepo.
- Do not add an archive notice to `llm-guidance`, and do not archive the GitHub repo.
- Consumers keep reading `llm-guidance` until `org-shared-later` plan 01.

## Operator steps (end of your response)

Commit and push org-shared `main`. llm-guidance stays as it is.

## Done when

- `org-shared/llm/` has the imported history and the path rewrites above.
- Podverse and MetaBoost still mount `llm-guidance`.
- `llm-guidance` is not archived.
