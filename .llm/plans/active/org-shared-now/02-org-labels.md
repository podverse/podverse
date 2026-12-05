# 02: Org-wide GitHub labels

Read `00-INDEX.md` first. Work from `PV_ROOT/org-shared` for the files this plan adds there.

## Checkout

Follow **Clean branches** in `00-INDEX.md`. Do not edit the primary Podverse or MetaBoost
checkouts.

| Repo | Branch | Worktree | Pull request |
| --- | --- | --- | --- |
| podverse | `chore/org-labels` | `PV_ROOT/podverse_chore_org_labels` | into `develop` |
| metaboost | `chore/org-labels` | `PV_ROOT/metaboost_chore_org_labels` | into `develop` |
| renovate-config | `chore/major-label` when it has `develop` | `PV_ROOT/renovate-config_chore_major_label` | into `develop` |

Create each worktree from `origin/develop` before editing that repo. org-shared commits on
`main` with no pull request, and only when that checkout is clean and on `main`. A symlink
into llm-guidance is edited in `PV_ROOT/llm-guidance` on a clean `main`, with no pull request.
If renovate-config has only `main`, do not create a worktree; ask which branch to use.

## Goal

One label list for the org, a script that syncs it to every in-scope repo, and `major` applied
by the shared Renovate preset. The monorepos stop carrying their own label copies.

## Inputs

- `PV_ROOT/podverse/scripts/github/setup-all-labels.sh`: today's 34 labels, with colors and
  descriptions. Use these exact values.
- `PV_ROOT/podverse/docs/repo-management/GITHUB-LABELS.md`: who applies each label.
- Live state: `gh label list -R podverse/podverse --limit 200 --json name,color,description`.
  Take the color and description for `major` from there.

## 1. `labels/labels.json`

```json
{
  "profiles": {
    "core": [{ "name": "bug", "color": "d73a4a", "description": "..." }],
    "monorepo": []
  }
}
```

- **core** (every in-scope repo): `bug`, `duplicate`, `enhancement`, `invalid`, `question`,
  `wontfix`, `technical-improvement`, `accessibility`, `documentation`, `task`,
  `more info needed`, `translations`, `blocked`, `published: awaiting verification`, `security`,
  `dependencies`, `docker`, `major`, `priority:critical`, `priority:high`, `priority:medium`,
  `priority:low`.
- **monorepo**: `apps`, `packages`, `docs`, `infra`, `ci`, `llm`, `scripts`, `tools`, `i18n`,
  `triage-bot`, `env:alpha`, `env:beta`, `env:prod`.

Every label in today's script appears in exactly one profile. If one is missing from both lists
above, put it in `monorepo` and say so in your final message.

## 2. `labels/repos.json`

```json
[
  { "repo": "podverse/podverse", "profiles": ["core", "monorepo"] },
  { "repo": "podverse/metaboost", "profiles": ["core", "monorepo"] }
]
```

Then add with `["core"]`: `podverse/partytime`, `podverse/pv-nixos-flake`,
`podverse/pv-dev-env`, `podverse/renovate-config`, `podverse/llm-guidance`,
`podverse/agent-tools`, `podverse/org-shared`.

## 3. `labels/sync-labels.sh`

Bash, `set -euo pipefail`, needs `gh` and `jq` (both in the flake).

- Default is a dry run: print what would be created, updated, or left alone, per repo.
- `--apply` makes the changes with `gh label create <name> --repo <r> --color <c> --description <d> --force`.
- `--repo owner/name` limits the run to one repo from `repos.json`.
- For each repo, list labels that exist on GitHub but are not in its profiles, under
  "Not in the org list". Never delete or rename them.
- Exit non-zero if `gh auth status` fails, with the fix in the message.

Keep it short and readable. `PV_ROOT/podverse/scripts/github/setup-all-labels.sh` shows the house
style for messages, but leave out its interactive delete prompt.

## 4. `docs/LABELS.md`

The two profiles as tables (name, color, description, who applies it). Include the "who applies"
notes from Podverse's `GITHUB-LABELS.md`, and `major`, which Renovate adds through the shared
preset. Add how to add a label (edit `labels.json`, dry run, then `--apply`) and how to add a repo.

## 5. Renovate preset (`PV_ROOT/renovate-config`)

In `default.json`, add `"addLabels": ["major"]` inside the existing `"major"` object, next to
`dependencyDashboardApproval`. Update its `README.md` where labels are described.

Check `git -C PV_ROOT/renovate-config branch -a`. If the repo has a `develop` branch, use
`chore/major-label` and a pull request into `develop`. If it has only `main`, stop before
writing operator commands and ask which branch to use.

## 6. Monorepos

Podverse, in `PV_ROOT/podverse_chore_org_labels`:

- Remove the `major` rule from `renovate.json` (the `packageRules` entry with
  `matchUpdateTypes: ["major"]`).
- Delete `scripts/github/setup-all-labels.sh`.
- Replace `docs/repo-management/GITHUB-LABELS.md` with a short pointer to
  `https://github.com/podverse/org-shared/blob/main/docs/LABELS.md` and the sync script, plus any
  Podverse-only notes about who applies a label (the PR labeler workflow, issue templates).
- `rg -n "setup-all-labels"` and fix every reference (Makefile, docs, rules, skills).
- `docs/repo-management/RENOVATE.md`: `major` comes from the shared preset.
- If a hit is a symlink into `llm-guidance`, edit that file in `PV_ROOT/llm-guidance`.
  Plan 06 imports that repo after this plan is committed. Do not edit `org-shared/llm` here.

MetaBoost, in `PV_ROOT/metaboost_chore_org_labels`: the same steps, and correct `RENOVATE.md`.

No GitHub issue (no product behavior change). No release scratchpad entry.

## Operator steps (end of your response)

Commit and push org-shared `main` (no pull request). For renovate-config and both monorepos,
commit from each worktree and open a pull request into `develop`, using the pull-request
block in **Clean branches**. One pull request per repo. After org-shared is pushed, from
`org-shared`:

```bash
./labels/sync-labels.sh
./labels/sync-labels.sh --apply
```

Tell the operator to read the "Not in the org list" output and decide per label. Nothing is
deleted automatically.

## Done when

- The dry run lists every in-scope repo with no errors.
- After `--apply`, every in-scope repo has its profile labels.
- No monorepo carries its own label script.
