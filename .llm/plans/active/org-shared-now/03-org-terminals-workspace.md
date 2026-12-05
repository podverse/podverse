# 03: Org terminals file and workspace file

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared` for the files this plan adds there.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse or MetaBoost
checkouts.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `chore/org-terminals` | `PV_ROOT/podverse_chore_org_terminals` | into `develop` |
| metaboost | `chore/org-terminals` | `PV_ROOT/metaboost_chore_org_terminals` | into `develop` |

Create each worktree from `origin/develop` before editing that repo. These branches are not
`chore/org-labels`. org-shared commits on `main` with no pull request, and only when that
checkout is clean and on `main`. A symlink into llm-guidance is edited in
`PV_ROOT/llm-guidance` on a clean `main`, with no pull request. Reading
`podverse_chore_pv_dev_env_integration` does not mean editing it.

## Goal

The multi-repo workspace and its cross-repo terminal tabs live in `org-shared`. Each product repo
keeps only its own tabs.

## Background

- The terminals extension (`fabiospampinato.vscode-terminals`) loads `.vscode/terminals.json`
  from each workspace folder. Before designing, confirm this from its code in
  `~/.cursor/extensions/fabiospampinato.vscode-terminals-*/`. In particular, check how `cwd` is
  resolved (relative to the folder that owns the file?) and what happens when two folders define
  a tab with the same name. Report what you found in your final message.
- `PV_ROOT/podverse/.vscode/terminals.json` has 27 tabs: Podverse's own tabs, then tabs with
  `cwd` set to `../partytime`, `../metaboost` (Metaboost Root, Dev, Docker, Tools),
  `../metaboost-registry`, `../llm-guidance`, and `../agent-tools`.
- `PV_ROOT/metaboost/.vscode/terminals.json` has 4 tabs (Root, Dev, Docker, Tools) for when
  MetaBoost is opened alone.
- `PV_ROOT/pv.code-workspace` is not in any repo.
- Rules that name tabs: `podverse/.cursor/rules/vscode-terminals-commands.mdc`,
  `podverse/.cursor/rules/vscode-terminals-mobile.mdc` (if it names sibling tabs), and
  `metaboost/.cursor/rules/vscode-terminals-commands.mdc`.

## Steps

### 1. Workspace file

Copy `PV_ROOT/pv.code-workspace` to `org-shared/org.code-workspace`. Folder paths become
relative to `org-shared` (`../podverse`, `../metaboost`, and so on), and `.` named `org-shared`
is the first folder. Keep only in-scope repos (see `00-INDEX.md`) plus podverse-ansible,
metaboost-registry, metaboost.cc, and k.podcastdj.com, which the operator still opens daily. Keep
the settings block as it is.

### 2. Org terminals file

Create `org-shared/.vscode/terminals.json`:

- An `Org Shared` tab with `cwd` `.`.
- Move the cross-repo tabs out of Podverse's file: partytime, Metaboost Registry, LLM Guidance,
  Agent Tools. Rewrite `cwd` so it resolves from org-shared.
- MetaBoost tabs: when the workspace is open, MetaBoost's own file already loads. If the
  extension shows both, drop the `Metaboost *` tabs from Podverse and rely on MetaBoost's file.
  Rename MetaBoost's own tabs to `Metaboost Root`, `Metaboost Dev`, `Metaboost Docker`, and
  `Metaboost Tools` so they don't collide with Podverse's `Root`, `Dev`, `Docker`, and `Tools`.
  Choose based on what you confirmed in Background.
- If `PV_ROOT/podverse_chore_pv_dev_env_integration/.vscode/terminals.json` has a `Dev Env` tab
  that is not on Podverse `develop` yet, add a matching tab here (`cwd` `../pv-dev-env`) and tell
  the operator to drop it from that branch before it merges.

### 3. Podverse and MetaBoost

Edit `PV_ROOT/podverse_chore_org_terminals` and `PV_ROOT/metaboost_chore_org_terminals`.

- Podverse `terminals.json` keeps only tabs whose `cwd` is `.`.
- Update both `vscode-terminals-commands` rules: product tabs come from each repo's own file,
  cross-repo tabs from `org-shared/.vscode/terminals.json`, and the shared workspace is
  `org-shared/org.code-workspace`. Keep the rule that agents name a real tab.
- `rg -n "pv.code-workspace"` across podverse, metaboost, and llm-guidance and point each hit at
  `org-shared/org.code-workspace`. If a hit is a symlink into `llm-guidance`, edit that file in
  `PV_ROOT/llm-guidance`. Plan 06 imports that repo after this plan is committed. Do not edit
  `org-shared/llm` here.

Branches: Podverse `chore/org-terminals`, MetaBoost `chore/org-terminals`. Rule-only edits under
`.cursor/` could use `llm/`, but `.vscode/` is outside the `llm/` paths, so use `chore/`. No
issue, no scratchpad entry.

## Operator steps (end of your response)

- Commit and push org-shared `main` (no pull request). Commit each monorepo from its worktree
  and open a pull request into `develop`, using the pull-request block in **Clean branches**.
  One pull request per repo.
- Open `org-shared/org.code-workspace` in Cursor, run "Terminals: Run" (or the extension's
  picker), and confirm every tab opens in the right directory with no duplicate names.
- After that works, the operator may delete `PV_ROOT/pv.code-workspace`.

## Done when

- Opening `org.code-workspace` shows every needed tab once.
- Opening Podverse or MetaBoost alone shows only that repo's tabs.
