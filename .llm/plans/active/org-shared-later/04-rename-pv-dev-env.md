# 04: Rename pv-dev-env to org-dev-env

Read `00-INDEX.md` first. Do not start until this set's gate is open. Also start only after
`chore/pv-dev-env-integration` has merged into `develop` in both Podverse and MetaBoost, and
plan 01 of this set is merged, so Podverse edits land on the `org-shared` submodule. Do not
start while plan 03 has uncommitted work: both can edit startup validation. Check with
`git -C PV_ROOT/podverse log origin/develop --oneline -- dev-env.env.example` and the MetaBoost
equivalent. If either integration branch has not merged, stop and tell the operator.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse or MetaBoost
checkouts.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `chore/org-dev-env` | `PV_ROOT/podverse_chore_org_dev_env` | into `develop` |
| metaboost | `chore/org-dev-env` | `PV_ROOT/metaboost_chore_org_dev_env` | into `develop` |

Create each worktree from `origin/develop` before editing that repo. org-dev-env and org-shared
commit on `main` with no pull request, and only when that checkout is clean and on `main`.
Edit `llm/` in the sibling org-shared checkout. Do not edit `llm-guidance`.

## Goal

The cross-product dev stack is named `org-dev-env` on GitHub, on disk, and in every reference.
It stays its own repo.

## Part A: operator renames (stop until they reply)

```bash
gh repo rename org-dev-env -R podverse/pv-dev-env --yes
mv ../pv-dev-env ../org-dev-env
git -C ../org-dev-env remote set-url origin git@github.com:podverse/org-dev-env.git
```

GitHub redirects the old URL, but nothing should rely on that.

## Part B: references

Find every hit with `rg -n --hidden -i "pv-dev-env|pv_dev_env|PV_DEV_ENV" -g '!node_modules' -g '!.git'`
in org-dev-env, podverse, metaboost, and org-shared.

- **org-dev-env** (`main`): README, AGENTS.md, Makefile, `flake.nix` description, `src/env/overrides.mjs`,
  and docs.
- **Env names:** rename `PV_DEV_ENV_*` variables to `ORG_DEV_ENV_*` everywhere they are defined
  or read. That includes Podverse `scripts/local-env/setup.sh`, `dev-env.env.example`, startup
  validation, and docs, and MetaBoost `scripts/local-env/setup.sh`,
  `home-override-env-files.inc.sh`, and `tools/generate-data`. Keep the file name `dev-env.env`;
  it is already neutral. The operator reruns `make link` in org-dev-env and
  `make local_env_setup` in each monorepo worktree.
- **org-shared:** `labels/repos.json`, `.vscode/terminals.json` (`Dev Env` tab `cwd`
  `../org-dev-env`), `org.code-workspace`, and the trunk-repo lists under `llm/`. Edit `llm/`
  in the sibling org-shared checkout, on `main`. Do not edit `llm-guidance`.
- **Podverse and MetaBoost:** in each worktree from **Checkout**. Docs, scripts, and terminal
  tabs from the `rg` above. Add a release scratchpad entry only if a shipped surface reads one
  of the renamed variables (local-only dev tooling does not count).

## Operator steps (end of your response)

Commit and push org-dev-env `main` and org-shared `main` (no pull requests). From each
monorepo worktree, commit and open a pull request into `develop`, using the pull-request
block in **Clean branches**. One pull request per repo. Then from org-dev-env run `make link`,
and in each monorepo worktree run
`make local_env_setup` and the normal local dev start to confirm the corpus still loads.

## Done when

- `rg -i "pv-dev-env|PV_DEV_ENV"` finds nothing outside git history and completed plans.
