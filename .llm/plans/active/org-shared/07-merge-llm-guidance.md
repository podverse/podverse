# 07: Merge llm-guidance into `org-shared/llm/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`. Do not start while plan 05 or 06 has
uncommitted work in a monorepo, because this plan changes their submodule.

## Goal

The shared rules, skills, prompts, and scripts live at `org-shared/llm/` with their history.
Podverse and MetaBoost mount `org-shared` as a submodule at `org-shared/` instead of
`llm-guidance/`. The llm-guidance repo is archived.

## Today

- `PV_ROOT/llm-guidance`: `MARKER`, `README.md`, `link-into-consumer.sh`, `rules/` (about 40),
  `skills/` (about 24), `prompts/`, `hooks/`, `scripts/remove-worktree.sh`, `test/`.
- Consumers: podverse and metaboost only. `.gitmodules` has `path = llm-guidance`,
  `url = ../llm-guidance.git`, `branch = main`. Each has 62 committed symlinks under
  `.cursor/rules`, `.cursor/skills`, `.cursor/prompts` that point at `../../llm-guidance/...`.
- `link-into-consumer.sh` treats its own directory as the store, requires it to sit inside the
  consumer, writes relative symlinks using the store's path, and prunes stale links whose target
  contains `llm-guidance`.
- Repo-only files in each consumer that name the submodule: `.cursor/rules/llm-guidance-load.mdc`,
  `.cursor/rules/llm-cursor-source.mdc`, `.prettierignore`, and others. Find them all with
  `rg -n --hidden "llm-guidance" -g '!node_modules' -g '!.git'`.

## Part A: history import (stop for the operator)

Write `scripts/migrate/import-repo-history.sh <source-git-url> <subdir>` in org-shared:

1. Clone the source into a temp directory.
2. `git filter-repo --to-subdirectory-filter <subdir>` there. Exit with install instructions if
   `git-filter-repo` is missing, and add it to the flake.
3. In org-shared, fetch the rewritten history and
   `git merge --allow-unrelated-histories --no-edit` it.
4. Remove the temp directory.

Check that the tree is clean first, and refuse if `<subdir>` already exists. Plan 08 reuses the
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
  it, update every load rule that reads it.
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

## Part C: consumers (Podverse and MetaBoost)

Branch `llm/org-shared-submodule` in each. Tell the operator to run the submodule swap first,
because it stages git changes. Stop until they reply:

```bash
git submodule deinit -f llm-guidance
git rm -f llm-guidance
git submodule add -b main ../org-shared.git org-shared
```

Then:

- From the consumer root, run `./org-shared/llm/link-into-consumer.sh`. Confirm every old link
  is gone and the new links resolve (`find .cursor -xtype l` prints nothing).
- `llm-guidance-load.mdc`: the `HEAD:org-shared` and `git -C org-shared` commands, and the
  `org-shared/llm/MARKER` path. Rename the file to `org-shared-load.mdc`, and update everything
  that names it.
- `llm-cursor-source.mdc`, `format-submodule-checkout` (if repo-only), `.prettierignore`
  (`org-shared/`), docs, scripts, and Makefiles: every `llm-guidance` hit from the `rg` above.
  That includes the clean-submodule checks in mobile store builds and abcdeploysteps, and the
  renovate prompts that cite `llm-guidance/skills/...`.
- `.vscode/terminals.json`: drop any tab that points at `../llm-guidance`.

## Archive

Add a short `README.md` notice to `PV_ROOT/llm-guidance`: moved to `podverse/org-shared` under
`llm/`.

## Operator steps (end of your response)

1. Commit and push org-shared `main`.
2. Commit the llm-guidance notice on `main` and push.
3. Commit each consumer's `llm/org-shared-submodule`, push with `-u`, open pull requests into
   `develop`, and merge both.
4. After both merge: `gh repo archive podverse/llm-guidance --yes`.
5. Existing worktrees need `git submodule update --init --recursive` after they merge `develop`.
   Older worktrees should be removed with `../org-shared/llm/scripts/remove-worktree.sh`.

## Done when

- Both consumers load rules through `org-shared/llm/` with no broken links.
- No file outside history says `llm-guidance` except the archive notice and this plan set.
