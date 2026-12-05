# 08: Merge agent-tools into `org-shared/agent-tools/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`. Plan 07 must be merged in both
consumers.

## Goal

The plan runner lives at `org-shared/agent-tools/plan-runner/` with its history. Podverse and
MetaBoost scripts find it in the sibling `org-shared` checkout. The agent-tools repo is archived.

## Today

- `PV_ROOT/agent-tools`: `README.md`, `renovate.json`, `plan-runner/` (`run-plan-set.mjs`,
  `models.json`, `package.json`, `package-lock.json`, `README.md`, `AGENTS.md`, its own
  `.cursor/rules`). Not a submodule. Consumers expect a sibling checkout.
- Consumers find it with `RUNNER_DIR="$(cd "$REPO_ROOT/.." && pwd)/agent-tools/plan-runner"`
  in `scripts/abcplan/run.sh`, `scripts/abcrenovate/run.sh`, `scripts/abctest/run.sh`, and
  `scripts/abcresume/find-stops.mjs` (which prints `node ../agent-tools/plan-runner/...`), in both
  Podverse and MetaBoost.
- Other references: `org-shared/llm/` skills (`abcplan`, `abcrenovate`, `abctestall`,
  `abcagentoptimize`, `abcwtpr`) and rules (`branch-naming`, `operator-only-git-operations`),
  each consumer's `copy-pasta-recommend-model.mdc`, `git-worktree-sibling` skill,
  `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, and the Agent Tools terminal tab.
  Find all with `rg -n --hidden "agent-tools" -g '!node_modules' -g '!.git'` in each repo.

## Decision: sibling checkout, not the submodule

Scripts use `PV_ROOT/org-shared/agent-tools/plan-runner`, the sibling checkout. The submodule
copy inside each monorepo and worktree would need its own `npm install` and pins an older commit.
The sibling is one install, always on `main`.

## Part A: history import (stop for the operator)

Tell the operator to run this and reply when it is done:

```bash
./scripts/migrate/import-repo-history.sh git@github.com:podverse/agent-tools.git agent-tools
```

## Part B: org-shared edits (after the reply)

- Delete `agent-tools/renovate.json`; the root `renovate.json` covers the repo. If
  `plan-runner/package.json` should join the root workspaces, add `agent-tools/*` to the root
  `workspaces`. Otherwise leave it standalone and say why.
- `agent-tools/README.md` and `plan-runner/README.md`: new paths and install command
  (`npm --prefix ../org-shared/agent-tools/plan-runner install` from a monorepo root).
- Every `../agent-tools/plan-runner` reference under `llm/` becomes
  `../org-shared/agent-tools/plan-runner`. Trunk-repo lists drop agent-tools.
- `.vscode/terminals.json`: the Agent Tools tab `cwd` becomes `agent-tools/plan-runner`.
  `org.code-workspace`: drop the agent-tools folder.

## Part C: consumers

Branch `chore/org-shared-agent-tools` in Podverse and MetaBoost (scripts change, so not `llm/`):

- `RUNNER_DIR` in the three `run.sh` scripts and the path in `find-stops.mjs`. Update the install
  hint each script prints when the runner is missing.
- Repo-only rules, skills, and docs from the `rg` above.
- Podverse `.vscode/terminals.json`: drop any tab that still points at `../agent-tools`.

## Archive

Add a moved notice to `PV_ROOT/agent-tools/README.md`.

## Operator steps (end of your response)

1. Commit and push org-shared `main`. Then run
   `npm --prefix ../org-shared/agent-tools/plan-runner install` from a monorepo root.
2. Commit the agent-tools notice on `main` and push.
3. Push both consumer branches with `-u`, open pull requests into `develop`, merge.
4. Smoke test: start any small plan set with `./scripts/abcplan/run.sh` in Podverse and confirm
   it finds the runner.
5. `gh repo archive podverse/agent-tools --yes`.

## Done when

- Both monorepos run plan sets from `org-shared/agent-tools/plan-runner`.
- `rg "agent-tools/plan-runner"` in the consumers shows only the new path.
