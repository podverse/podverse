# Org-shared later: wait for the Podverse Renovate queue

Do not run any plan in this directory yet.

The gate is `PV_ROOT/podverse/.llm/plans/active/renovate-pr-order.md`. Start this set when that
file is gone, or when its Order section has no items. That file is the open Renovate queue.
While it has items, merging this set collides with those pull requests: package manifests, both
lockfiles, and the guidance checkout those worktrees use.

`org-shared-now` plan 01 moves this directory into the org-shared repo. Run these prompts from
that checkout after the move. The relative path stays `.llm/plans/active/org-shared-later/`.

Background that does not change (naming, which repos are in scope, label and token decisions)
is in `../org-shared-now/00-INDEX.md` until that set is finished, then in
`.llm/plans/completed/org-shared-now/`.

## What this set does

Podverse adopts `@podverse/org-tokens`. Consumers swap the `llm-guidance` submodule for
`org-shared` and point their plan-runner scripts at `org-shared/agent-tools`. `pv-dev-env` is
renamed `org-dev-env`. Three future plans stay descriptions until their own start conditions
are true.

## Phase order

| Plan | File                                    | Depends on                                      |
| ---- | --------------------------------------- | ----------------------------------------------- |
| 01   | `01-swap-llm-guidance-submodule.md`     | gate open, `org-shared-now` plan 06 on `main`   |
| 02   | `02-point-consumers-at-agent-tools.md`  | 01 merged, `org-shared-now` plan 07 on `main`   |
| 03   | `03-podverse-adopt-tokens.md`           | gate open, 01 merged, package on npm            |
| 04   | `04-rename-pv-dev-env.md`               | 01 merged, integration branch merged, 03 clean  |
| 05   | `05-shared-web-components.md`           | 03 and `org-shared-now` plan 05 merged          |
| 06   | `06-shared-react-native.md`             | 03 merged                                       |
| 07   | `07-org-constants.md`                   | `@podverse/org-tokens` published                |

Plan 01 is first so later Podverse edits land on the `org-shared` submodule. The history import
already happened in `org-shared-now` plan 06. Plan 03 rewrites Podverse manifests and both
lockfiles, so it stays behind the gate even though plan 01 does not touch those files. Plans 05,
06, and 07 are future: an agent given one writes a detailed plan and stops.

## Clean branches

Do not edit the checkout the chat was started in, and do not switch its branch. That checkout
may be on another branch or hold uncommitted work. Leave it as it is, including a submodule
pointer that does not match the index.

Podverse and MetaBoost each get a new sibling worktree for that plan's branch. The worktree is
created from `origin/develop`, so the work starts at the current `develop` tip and does not
pick up uncommitted files from the primary checkout. Each repo gets its own branch and its own
pull request into `develop`. A plan that edits both repos creates two worktrees and two pull
requests. Do not put this plan's edits on a branch another plan uses, and do not add them to
the branch the chat started on.

The agent creates the worktree. That creates a local branch. It is not a commit. The agent
does not commit, push, or open the pull request.

From the primary checkout, before the first edit in that repo:

```bash
git fetch origin develop
git worktree add -b <type>/<slug> PV_ROOT/<repo>_<type>_<slug_underscored> origin/develop
git -C PV_ROOT/<repo>_<type>_<slug_underscored> submodule update --init --recursive
```

The directory name replaces every `/` and `-` in the branch with `_`. `chore/org-dev-env` in
MetaBoost is `PV_ROOT/metaboost_chore_org_dev_env`. Run `git fetch` and `git worktree add`
with `git -C` on the primary checkout (`PV_ROOT/podverse` or `PV_ROOT/metaboost`). Do not
`git checkout` or `git switch` there.

If the worktree path or the branch already exists, stop and report `git status --short` and
the branch name. Continue in that worktree only when the status is empty, the branch is the
one this plan names, and `origin/develop` is an ancestor of HEAD. If the branch is checked
out in the primary checkout, stop. Do not switch the primary checkout.

Every edit for that repo happens in its worktree. Do not copy `node_modules` or other
untracked files from the primary checkout.

`org-shared` and org-dev-env (still `pv-dev-env` until plan 04) commit on `main` and do not
get a pull request. The archive notices in llm-guidance and agent-tools also commit on `main`.
Before editing one, `git status --short` must be empty and the branch must be `main`. If
either check fails, stop. Do not stash, reset, or switch it.

End with the operator's commands, run from the worktree. One pull request per repo. Fish-safe:
no heredocs. Name the branch in the push. Add the files this plan changed.

```bash
git add <paths>
git commit -m 'Short why.'
git push -u origin <branch>
gh pr create --repo podverse/<repo> --base develop --head <branch> --title 'Short why.' --body 'What changed and how to verify it.'
```

Trunk repos use `git push origin main` and no pull request.

Plans 05, 06, and 07 are future. The detailed plan they write names the branch, the worktree
path, and the pull request for each repo, and it follows this section.

## Rules for every plan in this set

- Git commits, pushes, and pull requests are operator-only. The agent creates the worktree
  described in **Clean branches**, leaves the edits there, and ends with fish-safe `git` and
  `gh` commands. No heredocs in operator blocks. Name the branch in every push.
- Follow **Clean branches**. `org-shared` and org-dev-env commit on `main`. Podverse and
  MetaBoost use a `<type>/<slug>` branch from `origin/develop` and a pull request into
  `develop`.
- A plan that changes Podverse behavior files a GitHub issue first (`plan-github-issue`). Plans
  that only move guidance, docs, or tooling do not.
- A Podverse or MetaBoost change to a shipped surface adds a release scratchpad entry
  (`release-notes-scratchpad`).
- Do not run Podverse or MetaBoost tests. End with the operator's verification commands.
- When a step needs the operator, stop and say exactly what to run.
- Mark the plan done in `COPY-PASTA.md` and move the plan file to
  `.llm/plans/completed/org-shared-later/`.
