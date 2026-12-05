# Org-shared now: safe while Podverse Renovate pull requests are open

Every plan in this directory is safe to run before those pull requests merge. Run the prompts in
`COPY-PASTA.md` in order.

The plans that must wait are in `../org-shared-later/`. Do not run that set. Plan 01 moves both
directories into the org-shared repo, which is where this work lives. After that move, run the
rest of this set from the org-shared checkout. The relative paths stay the same.

## What this set does

It creates `org-shared` and fills it with the org label list, the shared terminal and workspace
files, and `@podverse/org-tokens`. MetaBoost adopts the package. The `llm-guidance` and
`agent-tools` histories are imported into `org-shared`.

It does not edit Podverse package manifests or lockfiles, swap the `llm-guidance` submodule, or
change the plan-runner path Podverse scripts use. Those steps are `org-shared-later`.

## Naming

Read `rules/org-naming.mdc` in the llm-guidance repo. Org-wide repos, packages, docs, and tabs
are `org-*`. "Podverse" or "PV" means only the Podverse monorepo. npm packages are
`@podverse/org-*`, because `@podverse` is the npm account the org owns.

## Layout on disk

All repos are sibling checkouts in one parent directory. This set calls it `PV_ROOT`
(`~/repos/pv` on the operator's machine). From the Podverse root, a sibling is `../<repo>`.

| Repo                | Role after this set                                                    |
| ------------------- | ---------------------------------------------------------------------- |
| `org-shared`        | New. Org docs, labels, terminals, workspace file, npm packages         |
| `podverse`          | Podverse monorepo. Still mounts `llm-guidance`                         |
| `metaboost`         | MetaBoost monorepo. Adopts `@podverse/org-tokens`                      |
| `llm-guidance`      | Still the live submodule. History is copied into `org-shared/llm/`    |
| `agent-tools`       | Still the checkout the plan runner uses. History is copied into `org-shared/agent-tools/` |
| `pv-dev-env`        | Unchanged. The rename is `org-shared-later` plan 04                    |
| `renovate-config`   | Stays separate. Gains the `major` label in the shared preset           |
| `partytime`         | Stays separate                                                         |
| `pv-nixos-flake`    | Stays separate                                                         |

## Repos in scope for org-wide labels and guidance

podverse, metaboost, partytime, pv-nixos-flake, pv-dev-env (later org-dev-env),
renovate-config, llm-guidance and agent-tools until they are archived, and org-shared.

Out of scope: podverse-ansible, the `v4v-io` repos (metaboost-registry, metaboost.cc), the
operator's personal `k.podcastdj.com`, and v4 repos that will be archived after the v5 launch.

## Decisions

- One repo, `org-shared`, committed on `main` with no pull requests (a trunk repo, like
  llm-guidance today).
- Labels: a core set on every in-scope repo, plus a `monorepo` profile for podverse and
  metaboost. The sync script reports labels that are not in the org list and never deletes them.
- `major` moves into the shared Renovate preset.
- Tokens: `@podverse/org-tokens` uses Podverse's semantic names and adds two shared themes from
  MetaBoost's gray palette: `graphite` (MetaBoost's default) and `graphite-light`.
- Podverse token adoption waits. It rewrites both lockfiles and the mobile manifest, which the
  open Renovate pull requests also touch. See `org-shared-later`.
- This set copies llm-guidance and agent-tools into org-shared. It does not archive them, and
  consumers keep their current checkouts until `org-shared-later`.

## Phase order

| Plan | File                               | Depends on                         |
| ---- | ---------------------------------- | ---------------------------------- |
| 01   | `01-create-org-shared.md`          | rule `org-naming` pushed           |
| 02   | `02-org-labels.md`                 | 01                                 |
| 03   | `03-org-terminals-workspace.md`    | 01                                 |
| 04   | `04-org-tokens-package.md`         | 01                                 |
| 05   | `05-metaboost-adopt-tokens.md`     | 04 published to npm                |
| 06   | `06-import-llm-guidance.md`        | 02, 03, and 05 committed           |
| 07   | `07-import-agent-tools.md`         | 06                                 |

02, 03, and 04 touch different files and may run in any order after 01. 02 and 03 can both edit
`llm-guidance`, so do not run those two at the same time. 06 waits until 02, 03, and 05 are
committed, because those plans can edit `llm-guidance` and the import should include those edits.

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

The directory name replaces every `/` and `-` in the branch with `_`. `chore/org-labels` in
Podverse is `PV_ROOT/podverse_chore_org_labels`. Run `git fetch` and `git worktree add` with
`git -C` on the primary checkout (`PV_ROOT/podverse` or `PV_ROOT/metaboost`). Do not
`git checkout` or `git switch` there.

If the worktree path or the branch already exists, stop and report `git status --short` and
the branch name. Continue in that worktree only when the status is empty, the branch is the
one this plan names, and `origin/develop` is an ancestor of HEAD. If the branch is checked
out in the primary checkout, stop. Do not switch the primary checkout.

Every edit for that repo happens in its worktree. Do not copy `node_modules` or other
untracked files from the primary checkout.

`org-shared`, llm-guidance, agent-tools, and pv-dev-env commit on `main` and do not get a
pull request. Before editing one, `git status --short` must be empty and the branch must be
`main`. If either check fails, stop. Do not stash, reset, or switch it.

renovate-config uses this same worktree procedure when it has a `develop` branch. When it has
only `main`, stop and ask, as the plan that edits it already says.

End with the operator's commands, run from the worktree. One pull request per repo. Fish-safe:
no heredocs. Name the branch in the push. Add the files this plan changed.

```bash
git add <paths>
git commit -m 'Short why.'
git push -u origin <branch>
gh pr create --repo podverse/<repo> --base develop --head <branch> --title 'Short why.' --body 'What changed and how to verify it.'
```

Trunk repos use `git push origin main` and no pull request.

## Rules for every plan in this set

- Git commits, pushes, and pull requests are operator-only. The agent creates the worktree
  described in **Clean branches**, leaves the edits there, and ends with fish-safe `git` and
  `gh` commands. No heredocs in operator blocks. Name the branch in every push.
- Follow **Clean branches**. `org-shared`, llm-guidance, agent-tools, and pv-dev-env commit on
  `main`. Podverse, MetaBoost, and any other repo with `develop` use a `<type>/<slug>` branch
  from `origin/develop` and a pull request into `develop`.
- A plan that changes Podverse behavior files a GitHub issue first (`plan-github-issue`). Plans
  that only move guidance, docs, or tooling do not.
- A Podverse or MetaBoost change to a shipped surface adds a release scratchpad entry
  (`release-notes-scratchpad`).
- Do not run Podverse or MetaBoost tests. End with the operator's verification commands.
  `org-shared` packages are the exception: the agent runs their build and tests, because the
  generated output is the deliverable.
- When a step needs the operator (create a repo, publish, push), stop and say exactly what to run.
- Mark the plan done in `COPY-PASTA.md` and move the plan file to
  `.llm/plans/completed/org-shared-now/`.
