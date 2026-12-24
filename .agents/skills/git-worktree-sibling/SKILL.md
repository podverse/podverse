---
name: git-worktree-sibling
description: Use when creating a Podverse worktree or saving plans.
---

# Git worktree — sibling directories

## When to use

- Starting or continuing any change in a sibling worktree while the primary checkout stays on
  whatever branch the operator has open.
- Keeping writes, commits, and branch changes out of the primary checkout.
- Telling the agent **which folder** to edit for a given branch.
- Saving plans: sibling `llm/<slug>` worktree with a PR, never the primary checkout.

## Layout

| Role                                    | Path                                                    |
| --------------------------------------- | ------------------------------------------------------- |
| Primary checkout (read-only for agents) | `/Users/mitcheldowney/repos/pv/podverse`                |
| Parent of all worktrees                 | `/Users/mitcheldowney/repos/pv/`                        |
| Feature worktree                        | `/Users/mitcheldowney/repos/pv/podverse_<branch_slug>/` |

Worktrees are **siblings** of `podverse`, not subdirectories inside it.

## Directory naming (canonical)

```text
podverse_<branch_slug>
```

Derive `<branch_slug>` from the git branch name:

1. Replace every `/` with `_`
2. Replace every `-` with `_`

Examples:

| Branch                       | Worktree directory                  |
| ---------------------------- | ----------------------------------- |
| `feature/tracking-consent`   | `podverse_feature_tracking_consent` |
| `feature/page-navigation-ux` | `podverse_page_navigation_ux`       |
| `chore/typeorm-v1`           | `podverse_chore_typeorm_v1`         |
| `llm/cursor-hooks`           | `podverse_llm_cursor_hooks`         |

Older worktrees may use hyphens (e.g. `podverse-typeorm-v1`); **prefer the underscore form** for new worktrees.

## Create a worktree

Run from the primary checkout. Do not run `git checkout` or `git switch` there. Creating the
worktree does not change the primary checkout's branch. The new branch must **not** already be
checked out in any worktree.

```bash
cd /Users/mitcheldowney/repos/pv/podverse
git fetch origin develop
git worktree add -b feature/tracking-consent ../podverse_feature_tracking_consent origin/develop
```

A new worktree does not populate the org-shared submodule. The symlinks under `.cursor/` are
already committed. From the new worktree root, before agent work in that window:

```bash
git submodule update --init --recursive
```

`org-shared/llm/MARKER` should be readable after that. Run the same command again after a later
pull in that worktree changes the recorded commit.
`./org-shared/llm/link-into-consumer.sh` is for a shared file that was added or removed.

Create a new branch at the same time, allow its `.envrc`, and open it in its own Cursor or
OpenCode window (shown for Cursor; open the same directory in OpenCode):

```bash
git fetch origin develop
git worktree add -b feature/my-feature ../podverse_feature_my_feature origin/develop
direnv allow ../podverse_feature_my_feature
cursor --new-window ../podverse_feature_my_feature
```

Then, in the **Root** tab of the new window:

```bash
make local_env_worktree_setup
npm run deps:init
```

`direnv allow` runs from the creating window because a pasted block runs as one command line in
fish: allowing inside the new window's first paste would not load the Nix shell for the lines
after it. The new window's first prompt builds the worktree's direnv cache, which can take a
moment.

## Plan sets in a worktree

Each plan set has its own worktree, branch, and PR. A plan-only change uses an `llm/<slug>`
branch and opens a draft PR that stays draft until work is complete; never edit plan files in
the primary checkout. Never merge plan files to `develop`; update, split, or close a draft
per **plan-lifecycle**. Follow the root `AGENTS.md` draft-PR rule and **plan-completion** for
plan-file cleanup. **abctestall** and **abctestdeferred** also run in a sibling worktree
and leave their fixes unstaged there. The worktree is opened in its own Cursor or OpenCode
window, so the chat that answers a stopped run (**abcresume**), and any fix made by hand, works
in that worktree. A chat in another window reads the other checkout's `.artifacts/plan-runner/`
and edits the other checkout's files.

The plan-runner run itself does not depend on the window: `run.sh` changes to its own checkout,
and every agent starts there. A run started from another window's terminal is already in the
right worktree; open the worktree's window for the chat, and keep the starting window open, since
closing it ends its terminal and the run.

## Worktree ownership and handoff

- A worktree belongs to one branch and one owning draft PR or plan. Reuse the worktree and
  update that PR while it is open; do not create a second worktree for the same slice.
- Split independent work into a new worktree and draft PR. When a draft is superseded or
  merged, close it and remove the worktree with the remove script or **abcworktreesclean**.
- Before a session hands off or archives, update the owning draft PR body or plan with a
  `## Handoff` section: **Done**, **Next agent work**, **Operator decisions**, **Operator
  actions**, and **Open questions and blockers** (write `none` when empty). Leave the worktree
  clean and pushed; no remaining work or operator step lives only in chat or a worktree.
- A completion gate such as live OpenBao only blocks completion. Keep startable slices in
  Next agent work and say where the session must stop. Plan-only draft PRs stay draft.

### How an agent gives the commands

Lead the commands with a bold **Fresh worktree required** line that names the set and says why.
Then give two blocks, in this order. The blocks use `--harness cursor` and `cursor --new-window`;
when the chat runs in OpenCode, use `--harness opencode` on every run command and open the new
worktree directory in the OpenCode window instead of `cursor --new-window`.

**Block 1 — Root tab of the current window.** Create every worktree the reply calls for, allow
each `.envrc`, and open each in a new window. A plan-only set uses an `llm/<slug>` branch. Plan
files are written in that worktree, never in the primary checkout. If a plan folder exists in
the primary checkout from an earlier mistake, move only that folder into the worktree; nothing
else crosses over. For implementation use a `feature/` or `fix/` branch instead.

```bash
git fetch origin develop
git worktree add -b llm/<slug> ../podverse_llm_<slug_underscored> origin/develop
direnv allow ../podverse_llm_<slug_underscored>
cursor --new-window ../podverse_llm_<slug_underscored>
```

For implementation, replace the branch with `feature/<slug>` or `fix/<slug>` and use the
matching `podverse_feature_<slug>` or `podverse_fix_<slug>` directory.

OpenCode: open `../podverse_feature_<slug_underscored>` in OpenCode instead of the
`cursor --new-window` line.

A new worktree does not populate the org-shared submodule. The symlinks under `.cursor/` are
already committed. From the new worktree root, before agent work in that window:

```bash
git submodule update --init --recursive
```

`org-shared/llm/MARKER` should be readable after that. Run the same command again after a later
pull in that worktree changes the recorded commit.
`./org-shared/llm/link-into-consumer.sh` is for a shared file that was added or removed.

Leave out the `mkdir` and `mv` lines when the set is already committed on the base.

**Block 2 — Root tab of the worktree's window**, one block per worktree, each naming its window:

```bash
make local_env_worktree_setup
npm run deps:init
./scripts/abcplan/run.sh plan <slug> --harness cursor
```

Use `run <slug>` instead of `plan <slug>` when the set is already planned. Use
`--harness opencode` on an OpenCode run. A plain plan set uses
`node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs <slug> --harness cursor` (or
`--harness opencode`).

### Base and scope

- The base is `origin/develop` unless the work needs committed but unmerged commits; then name
  that branch or commit. Work that needs uncommitted changes from another checkout waits until
  they are committed, and the reply says so.
- When a request splits into sets that could ship separately and share no files, recommend one
  worktree per set and give all of block 1 before any block 2.

### Across parallel worktrees

- Every set that adds a linear migration sees the same last number. The set that merges second
  rebases, renumbers its migration, moves the readiness marker, and runs
  `make db_regen_linear_baseline` and `make db_verify_linear_baseline`. Mobile SQLite migration
  versions follow the same rule. Never hand-merge the `.sql.gz` baselines.
- Unit tests, type-check, and lint run in any worktree at any time. API integration, web E2E, and
  Maestro share fixed ports, containers, test databases, and simulators, so they run in one
  worktree at a time, after rebasing on `develop`.
- Merge in dependency order and rebase the open worktrees after each merge.

## Primary checkout has uncommitted work

The primary checkout belongs to the operator. If it is dirty or has a branch checked out, do
not stash, switch, restore, reset, clean, or commit there. Leave it as it is and ask the
operator. Start new work in a fresh sibling worktree from `origin/develop`.

## Daily workflow

- **Edit code and docs** only in a sibling worktree (`podverse_*`), never in `podverse` even
  when it is on `develop`.
- **Commands** still run from that worktree’s root (same as monorepo root): `./scripts/nix/with-env npm run lint`, `make e2e_test_web_report_spec`, etc.
- **First-time env in a worktree:** `make local_env_worktree_setup` (links home overrides, applies persisted DB/MQ/Valkey secrets, syncs Postgres passwords when the container is running).
- **Open in the harness** as its own window (`cursor --new-window <dir>` in Cursor; open `<dir>` in
  OpenCode), one window per worktree.

List worktrees:

```bash
cd /Users/mitcheldowney/repos/pv/podverse
git worktree list
```

## Remove a worktree

When the operator asks to remove worktrees, the commands run from the primary checkout. Its
branch can stay as the operator left it; do not switch it. The checkout can remove every
other sibling in one paste, including a merge worktree whose branch is already merged. A
checkout cannot remove itself, so do not give the paste for a feature or merge worktree.

Give `../org-shared/llm/scripts/remove-worktree.sh`. That is the org-shared repo beside this
checkout. `git worktree remove` stops when the worktree has a submodule checked out, which
these checkouts do (`org-shared`). The script removes that kind of worktree. It leaves the
primary checkout and that checkout's submodules in place. It stops when the worktree has
uncommitted or untracked files, or a submodule commit that is only in that worktree, and it
prints those paths. Say what `--force` would discard before adding it. `--delete-branch` runs
`git branch -d` and leaves a branch that is not in the current tip.

```bash
cd /Users/mitcheldowney/repos/pv/podverse
../org-shared/llm/scripts/remove-worktree.sh --delete-branch ../podverse_feature_tracking_consent
```

Several worktrees are extra path arguments on that same command. Do not paste
`git worktree remove` or `git worktree prune`. The always-on rule is
**worktree-remove-script**.

## Agent rules

1. Before editing files, confirm **which worktree** matches the user's branch (`git worktree list` or ask). Create one from `origin/develop` if none exists.
2. Never implement, edit, stage, commit, or switch branches in the primary checkout, including while it is on `develop`. The operator may explicitly tell you to work in the current checkout; otherwise use a sibling worktree.
3. When the user names a branch (e.g. `feature/tracking-consent`), resolve the directory as `podverse_feature_tracking_consent` under `repos/pv/`.
4. Plans for deferred work, plan-only work, and plan fragments live under `.llm/plans/active/` in the **worktree** that owns the branch, never in the primary checkout. A plan-only branch uses `llm/<slug>` and opens a draft PR that stays draft until work is complete.
5. Worktree removal commands run from the primary checkout, whose branch can stay as the operator left it. See **Remove a worktree**.
6. Never create, edit, stage, or commit any file, including a plan file, in the primary checkout. If a request is only to save a plan or plan fragment, use a sibling worktree named for the branch and open a PR; keep it draft only under the root draft PR rule.

## Related

- **abcplan** and **abcresume** — plan sets and stopped runs, both from the worktree's window
- **abcissue** — plans also use a sibling `llm/<slug>` worktree and a PR; implementation uses a feature/fix worktree per this skill
- **mobile-worktree-scope** — which mobile tracks can run in parallel worktrees
- Contributor LLM overview: [docs/development/llm/DOCS-DEVELOPMENT-LLM.md](/docs/development/llm/DOCS-DEVELOPMENT-LLM.md)
- Nix wrapper (run from worktree root): [nix-terminal-wrapper](/.cursor/rules/nix-terminal-wrapper.mdc) skill / `.cursor/rules/nix-terminal-wrapper.mdc`
