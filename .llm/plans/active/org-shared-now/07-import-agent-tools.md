# 07: Import agent-tools into `org-shared/agent-tools/`

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared`. Plan 06 must be on org-shared `main`.
The import script and the `llm/` tree come from that plan.

## Checkout

org-shared is a trunk repo. Edit it only when `git status --short` is empty and the branch is
`main`. If not, stop. Do not create a branch, do not use a worktree, and do not open a pull
request. Do not edit Podverse or MetaBoost.

## Goal

The plan runner lives at `org-shared/agent-tools/plan-runner/` with its history. Podverse and
MetaBoost scripts keep finding the runner at the sibling `agent-tools` checkout. This plan does
not change either monorepo, and it does not archive `agent-tools`. The script-path change is
`org-shared-later` plan 02.

## Today

- `PV_ROOT/agent-tools`: `README.md`, `renovate.json`, `plan-runner/` (`run-plan-set.mjs`,
  `models.json`, `package.json`, `package-lock.json`, `README.md`, `AGENTS.md`, its own
  `.cursor/rules`). Not a submodule. Consumers expect a sibling checkout.
- Consumers find it with `RUNNER_DIR="$(cd "$REPO_ROOT/.." && pwd)/agent-tools/plan-runner"`
  in `scripts/abcplan/run.sh`, `scripts/abcrenovate/run.sh`, `scripts/abctest/run.sh`, and
  `scripts/abcresume/find-stops.mjs`. Leave those paths alone.

## Decision: sibling checkout, not the submodule

When consumers switch, scripts will use `PV_ROOT/org-shared/agent-tools/plan-runner`, the sibling
checkout. The submodule copy inside each monorepo and worktree would need its own `npm install`
and pins an older commit. The sibling is one install, always on `main`. That switch is
`org-shared-later` plan 02. This plan only prepares the tree.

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

## Do not

- Do not edit `RUNNER_DIR` or `find-stops.mjs` in Podverse or MetaBoost.
- Do not add an archive notice to `agent-tools`, and do not archive the GitHub repo.
- Consumers keep using `../agent-tools` until `org-shared-later` plan 02.

## Operator steps (end of your response)

Commit and push org-shared `main`. Then run
`npm --prefix ../org-shared/agent-tools/plan-runner install` from a monorepo root, so the copied
runner is installed. Leave the existing `../agent-tools` install in place. The Renovate queue
still uses that one.

## Done when

- `org-shared/agent-tools/plan-runner/` has the imported history.
- Podverse and MetaBoost scripts still point at `../agent-tools/plan-runner`.
- `agent-tools` is not archived.
