# 01: Create the org-shared repo and move both plan sets into it

Read `00-INDEX.md` first.

## Goal

A new local repo at `PV_ROOT/org-shared` with the skeleton every later plan builds on. Both plan
sets move from Podverse into it: this one (`org-shared-now`) and the set that waits
(`org-shared-later`). The operator creates the GitHub repo and pushes.

Do not run anything in `org-shared-later`.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the Podverse checkout the chat was
started in, and do not switch its branch.

The Podverse change is only the deletion of the two plan directories. Before creating a
worktree, confirm both directories are on `origin/develop`:

```bash
git -C PV_ROOT/podverse fetch origin develop
git -C PV_ROOT/podverse cat-file -e origin/develop:.llm/plans/active/org-shared-now/00-INDEX.md
git -C PV_ROOT/podverse cat-file -e origin/develop:.llm/plans/active/org-shared-later/00-INDEX.md
```

If either `cat-file` fails, stop. Do not create the worktree, and do not delete the directories
from the checkout that has them.

When both exist:

```bash
git -C PV_ROOT/podverse worktree add -b llm/org-shared-plans-move PV_ROOT/podverse_llm_org_shared_plans_move origin/develop
git -C PV_ROOT/podverse_llm_org_shared_plans_move submodule update --init --recursive
```

Copy the plan directories from that worktree. Delete them only there. The pull request is
`llm/org-shared-plans-move` into `develop`.

`org-shared` is a new repo on `main` (no pull request). llm-guidance is edited only when
`git -C PV_ROOT/llm-guidance status --short` is empty and the branch is `main`. If not, stop.
The operator commits that edit on `main`. Do not open a pull request for it.

## Before you start

Confirm `PV_ROOT/llm-guidance/rules/org-naming.mdc` exists. If it does not, stop and tell the
operator the naming rule must be committed first.

Ask the operator one question, then continue: license for `org-shared`, MIT or AGPL-3.0? (MIT lets
outside apps use the published packages. AGPL-3.0 matches Podverse.)

## Steps

### 1. Create the repo

`git init -b main PV_ROOT/org-shared`. Do not commit.

### 2. Skeleton

```text
org-shared/
  README.md
  AGENTS.md
  LICENSE
  .gitignore              node_modules, dist, .direnv, .DS_Store
  .envrc                  use flake
  flake.nix, flake.lock   copy the shape of PV_ROOT/pv-dev-env/flake.nix (Node 24, plus gh, jq)
  package.json            private root, "workspaces": ["packages/*"], engines node >=24
  renovate.json           extends github>podverse/renovate-config, like PV_ROOT/agent-tools/renovate.json
  docs/                   org docs (LABELS.md arrives in plan 02)
  labels/                 empty until plan 02 (add .gitkeep)
  packages/               empty until plan 04 (add .gitkeep)
  .cursor/rules/
  .llm/plans/active/
  .llm/plans/completed/
```

Do not create `flake.lock` by hand. Tell the operator to run `nix flake lock` (operator step 1).

### 3. README.md

Short. What the repo is (org-wide files shared by the organization's repos), what lives here
today, and what arrives later (labels, terminals and workspace file, `@podverse/org-tokens`, LLM
guidance under `llm/`, agent tools under `agent-tools/`). It commits on `main` without pull
requests. Link both plan indexes:

- `.llm/plans/active/org-shared-now/00-INDEX.md` (run this set)
- `.llm/plans/active/org-shared-later/00-INDEX.md` (do not run until its gate is open)

### 4. AGENTS.md

Cover:

- Trunk repo: commit on `main`, push is `git push origin main`, no pull requests. Agents do not
  commit or push unless the operator's current message asks.
- Naming: follow `org-naming`.
- Plans live in `.llm/plans/active/` and move to `.llm/plans/completed/` when done. Two sets are
  active after this plan: `org-shared-now` and `org-shared-later`. Run `org-shared-now` only.
- Packages under `packages/` publish to npm as `@podverse/org-*` from a git tag. Agents run a
  package's own build and tests when they change it. Agents never publish.
- Operator commands are fish-safe and go in fenced `bash` blocks.

### 5. Cursor rules

Copy these into `org-shared/.cursor/rules/` as normal files (plan 06 replaces them with symlinks
into `llm/`):

- `PV_ROOT/llm-guidance/rules/org-naming.mdc`
- `PV_ROOT/llm-guidance/rules/fish-operator-commands.mdc`
- `PV_ROOT/podverse/.cursor/rules/public-repo-no-secrets.mdc` (drop the Podverse-only lines about
  the rehearsal account and EAS)
- `PV_ROOT/partytime/.cursor/rules/operator-next.mdc`

### 6. Move both plan sets

Copy these directories from the worktree into the same paths under
`PV_ROOT/org-shared/.llm/plans/active/`:

- `PV_ROOT/podverse_llm_org_shared_plans_move/.llm/plans/active/org-shared-now/`
- `PV_ROOT/podverse_llm_org_shared_plans_move/.llm/plans/active/org-shared-later/`

Delete them only in that worktree. Do not delete them from any other checkout. Continue from
the copies in org-shared. Mark plan 01 done in `COPY-PASTA.md` and move this file to
`.llm/plans/completed/org-shared-now/` in org-shared.

### 7. Trunk-repo lists

`org-shared` is a trunk repo. In `PV_ROOT/llm-guidance`, add it wherever the trunk repos are
listed (llm-guidance, agent-tools, pv-dev-env). Find them with
`rg -n "pv-dev-env" PV_ROOT/llm-guidance`. Today that is `rules/branch-naming.mdc`,
`rules/operator-only-git-operations.mdc`, and `skills/abcwtpr/SKILL.md`. Keep the wording
pattern of each file. Plan 06 imports this repo after that edit is committed, so the edit belongs
in llm-guidance, not in `org-shared/llm`.

### 8. Workspace file

Add `org-shared` as the first folder in `PV_ROOT/pv.code-workspace` so the operator can open it.
Plan 03 moves that file into the repo.

## Operator steps (end of your response)

1. `nix flake lock` in `org-shared`, then `direnv allow`.
2. Create and push the GitHub repo:

```bash
gh repo create podverse/org-shared --public --description 'Org-wide shared files, packages, and agent guidance'
git -C ../org-shared add -A
git -C ../org-shared commit -m 'Create org-shared with skeleton and both org-shared plan sets.'
git -C ../org-shared remote add origin git@github.com:podverse/org-shared.git
git -C ../org-shared push -u origin main
```

3. Commit llm-guidance on `main` (trunk list change) and push `main`.
4. In the Podverse worktree `PV_ROOT/podverse_llm_org_shared_plans_move`, commit only the
   deletion of the two plan directories, push `llm/org-shared-plans-move`, and open a pull
   request into `develop`. Use the pull-request block in **Clean branches**. Do not commit
   from the primary Podverse checkout.

Write the exact commands with paths relative to where the operator runs them.

## Done when

- `org-shared` exists with the skeleton, rules, and both plan sets.
- Podverse no longer has `.llm/plans/active/org-shared-now/` or
  `.llm/plans/active/org-shared-later/`.
- llm-guidance lists `org-shared` as a trunk repo.
- `org-shared-later` is present and has not been executed.
