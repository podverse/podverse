# 01: Point Podverse and MetaBoost at `org-shared/llm/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`. Do not start until this set's gate is
open, and until `org-shared-now` plan 06 is on org-shared `main`. The history import and the
path rewrites under `llm/` are already done. This plan does not import again.

## Goal

Podverse and MetaBoost mount `org-shared` as a submodule at `org-shared/` instead of
`llm-guidance/`. The llm-guidance repo is archived after both pull requests merge.

## Today

- Consumers: podverse and metaboost only. `.gitmodules` has `path = llm-guidance`,
  `url = ../llm-guidance.git`, `branch = main`. Each has committed symlinks under
  `.cursor/rules`, `.cursor/skills`, `.cursor/prompts` that point at `../../llm-guidance/...`.
- `org-shared/llm/` already contains that tree, with submodule paths rewritten.
- Repo-only files in each consumer that name the submodule: `.cursor/rules/llm-guidance-load.mdc`,
  `.cursor/rules/llm-cursor-source.mdc`, `.prettierignore`, and others. Find them all with
  `rg -n --hidden "llm-guidance" -g '!node_modules' -g '!.git'`.

## Submodule swap (stop for the operator)

Branch `llm/org-shared-submodule` in each monorepo. Tell the operator to run the submodule swap
first, because it stages git changes. Stop until they reply. From each monorepo root:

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
`llm/`. Archive the GitHub repo only after both consumer pull requests have merged.

## Operator steps (end of your response)

1. Commit each consumer's `llm/org-shared-submodule`, push with `-u`, open pull requests into
   `develop`, and merge both.
2. Commit the llm-guidance notice on `main` and push.
3. After both consumer pull requests merge: `gh repo archive podverse/llm-guidance --yes`.
4. Existing worktrees need `git submodule update --init --recursive` after they merge `develop`.
   Older worktrees should be removed with `../org-shared/llm/scripts/remove-worktree.sh`.

## Done when

- Both consumers load rules through `org-shared/llm/` with no broken links.
- No file outside history says `llm-guidance` except the archive notice and the plan sets.
