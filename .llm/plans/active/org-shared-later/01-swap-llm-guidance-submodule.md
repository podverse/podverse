# 01: Point Podverse and MetaBoost at `org-shared/llm/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared` only to read this plan. Do not start
until this set's gate is open, and until `org-shared-now` plan 06 is on org-shared `main`. The
history import and the path rewrites under `llm/` are already done. This plan does not import
again.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse or MetaBoost
checkouts, and do not run the submodule commands there.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `llm/org-shared-submodule` | `PV_ROOT/podverse_llm_org_shared_submodule` | into `develop` |
| metaboost | `llm/org-shared-submodule` | `PV_ROOT/metaboost_llm_org_shared_submodule` | into `develop` |

Create both worktrees from `origin/develop` before the stop below. The archive notice is
edited in `PV_ROOT/llm-guidance` only when that checkout is clean and on `main`, with no pull
request.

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

Create both worktrees first. Tell the operator to run the submodule swap inside each worktree,
because it stages git changes. Stop until they reply. Do not run these commands in the primary
checkouts. From each worktree root:

```bash
git submodule deinit -f llm-guidance
git rm -f llm-guidance
git submodule add -b main ../org-shared.git org-shared
```

Then:

- From the worktree root, run `./org-shared/llm/link-into-consumer.sh`. Confirm every old link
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

1. From each worktree, commit `llm/org-shared-submodule`, push with `-u`, and open a pull
   request into `develop`, using the pull-request block in **Clean branches**. One pull request
   per repo. Merge both.
2. Commit the llm-guidance notice on `main` and push.
3. After both consumer pull requests merge: `gh repo archive podverse/llm-guidance --yes`.
4. Existing worktrees need `git submodule update --init --recursive` after they merge `develop`.
   Older worktrees should be removed with `../org-shared/llm/scripts/remove-worktree.sh`.

## Done when

- Both consumers load rules through `org-shared/llm/` with no broken links.
- No file outside history says `llm-guidance` except the archive notice and the plan sets.
