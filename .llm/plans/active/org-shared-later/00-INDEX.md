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

## Rules for every plan in this set

- Git is operator-only. Leave changes in the working tree and end with fish-safe `git` and `gh`
  commands. No heredocs in operator blocks. Name the branch in every push.
- `org-shared` and org-dev-env commit on `main`. Podverse and MetaBoost use a `<type>/<slug>`
  branch from `develop` and a pull request into `develop`.
- A plan that changes Podverse behavior files a GitHub issue first (`plan-github-issue`). Plans
  that only move guidance, docs, or tooling do not.
- A Podverse or MetaBoost change to a shipped surface adds a release scratchpad entry
  (`release-notes-scratchpad`).
- Do not run Podverse or MetaBoost tests. End with the operator's verification commands.
- When a step needs the operator, stop and say exactly what to run.
- Mark the plan done in `COPY-PASTA.md` and move the plan file to
  `.llm/plans/completed/org-shared-later/`.
