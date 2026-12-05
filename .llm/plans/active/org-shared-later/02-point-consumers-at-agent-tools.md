# 02: Point Podverse and MetaBoost at `org-shared/agent-tools/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared` only to read this plan. Plan 01 of this
set must be merged in both consumers. `org-shared-now` plan 07 must be on org-shared `main`.
The history import is already done.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse or MetaBoost
checkouts.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `chore/org-shared-agent-tools` | `PV_ROOT/podverse_chore_org_shared_agent_tools` | into `develop` |
| metaboost | `chore/org-shared-agent-tools` | `PV_ROOT/metaboost_chore_org_shared_agent_tools` | into `develop` |

Create each worktree from `origin/develop` before editing that repo. The archive notice is
edited in `PV_ROOT/agent-tools` only when that checkout is clean and on `main`, with no pull
request.

## Goal

Podverse and MetaBoost scripts find the plan runner in the sibling `org-shared` checkout. The
agent-tools repo is archived after both pull requests merge.

## Today

- The runner is at `org-shared/agent-tools/plan-runner/` with its history.
- Consumers still find it with `RUNNER_DIR="$(cd "$REPO_ROOT/.." && pwd)/agent-tools/plan-runner"`
  in `scripts/abcplan/run.sh`, `scripts/abcrenovate/run.sh`, `scripts/abctest/run.sh`, and
  `scripts/abcresume/find-stops.mjs` (which prints `node ../agent-tools/plan-runner/...`), in both
  Podverse and MetaBoost.
- Skills under `org-shared/llm/` already say `../org-shared/agent-tools/plan-runner`. After plan
  01, consumers load those skills. This plan updates the scripts to match.

## Decision: sibling checkout, not the submodule

Scripts use `PV_ROOT/org-shared/agent-tools/plan-runner`, the sibling checkout. The submodule
copy inside each monorepo and worktree would need its own `npm install` and pins an older commit.
The sibling is one install, always on `main`.

## Consumers

In each worktree from **Checkout** (scripts change, so the branch is `chore/`, not `llm/`):

- `RUNNER_DIR` in the three `run.sh` scripts and the path in `find-stops.mjs`. Update the install
  hint each script prints when the runner is missing.
- Repo-only rules, skills, and docs. Find them with
  `rg -n --hidden "agent-tools" -g '!node_modules' -g '!.git'` in each repo. Skip hits under the
  `org-shared` submodule. Those were updated by `org-shared-now` plan 07.
- Podverse `.vscode/terminals.json`: drop any tab that still points at `../agent-tools`.

## Archive

Add a moved notice to `PV_ROOT/agent-tools/README.md`. Archive the GitHub repo only after both
consumer pull requests have merged.

## Operator steps (end of your response)

1. From each worktree, commit, push with `-u`, and open a pull request into `develop`, using
   the pull-request block in **Clean branches**. One pull request per repo. Merge both.
2. Commit the agent-tools notice on `main` and push.
3. Smoke test: start any small plan set with `./scripts/abcplan/run.sh` in Podverse and confirm
   it finds the runner at `../org-shared/agent-tools/plan-runner`.
4. `gh repo archive podverse/agent-tools --yes`.

## Done when

- Both monorepos run plan sets from `org-shared/agent-tools/plan-runner`.
- `rg "agent-tools/plan-runner"` in the consumers shows only the new path, outside history.
