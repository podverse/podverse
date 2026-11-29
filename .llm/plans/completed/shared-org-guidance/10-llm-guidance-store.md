**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# LLM guidance store

Create the shared guidance repo and the link script. Do not move or rewrite existing skill, rule, prompt, or hook bodies. Do not edit Podverse or MetaBoost in this plan. Plans 11 and 12 wire the consumers after this repo is on GitHub.

## Rows

R5, R8, R9, R11, R13, R14, R19, R22, R27, R28, R29, R31, R32

## Runs after

none

## Files

Checkout `/Users/mitcheldowney/repos/pv/llm-guidance` (new repo). These paths are not in the Podverse tree:

- ../llm-guidance/README.md
- ../llm-guidance/MARKER
- ../llm-guidance/link-into-consumer.sh
- ../llm-guidance/test/link-into-consumer.sh
- ../llm-guidance/rules/.gitkeep
- ../llm-guidance/skills/.gitkeep
- ../llm-guidance/prompts/.gitkeep
- ../llm-guidance/hooks/.gitkeep

## Tests

- Shell test `bash test/link-into-consumer.sh` from `/Users/mitcheldowney/repos/pv/llm-guidance`. No API integration, Playwright, or Maestro.

## Release scratchpad

none. This is agent guidance, which the scratchpad rule excludes.

## Issue

none

## Model lock

R32 is settled by the operator. This set and its offshoots use only Cursor Grok 4.7, reasoning high. Fast stays off. That lock covers planning steps, these numbered plans, and the implementation prompts Assemble writes. Do not write the lock into the store. Do not edit the offshoot reminder files.

## Decisions

The mechanism below is the recommendation review should accept or replace before Assemble. Detail is in this section so an implementer does not pick a different one.

### Choice

Use a separate git repo named `llm-guidance`, remote `git@github.com:podverse/llm-guidance.git`, default branch `develop`. Podverse and MetaBoost each carry it as a submodule at `llm-guidance/` and load it with per-item symlinks into that consumer's `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts`. The link script in this plan creates those symlinks. A real file in the consumer named `llm-guidance-load.mdc` (plans 11 and 12) tells the agent to stop when `llm-guidance/MARKER` is missing.

Podverse-LLM is not used.

### Why this is the simplest mechanism that still loads

Cursor injects project rules from `.cursor/rules/**/*.mdc` and discovers skills from `.cursor/skills/<name>/SKILL.md` at the repo root. Nested `.cursor/rules` and `.cursor/skills` apply to files under that nested directory, so a submodule that only contains its own `.cursor/` tree would not cover the rest of Podverse or MetaBoost. The shared files have to appear at the consumer root's scanned paths.

Per-item symlinks are the shape that reaches those paths:

- A symlink of one `.mdc` file, and a symlink of one skill folder, are what desktop discovery follows.
- A symlink of a directory of rules under `.cursor/rules` is unreliable. On the Cursor forum (March 2026, thread 152918) a directory symlink was not loaded, while individual file symlinks were.
- The Cursor SDK drops a skill whose canonical path is outside the workspace. Plan-runner uses that SDK. A symlink to a sibling checkout next to the consumer resolves outside the workspace, so the runner would silently miss the shared skills. The staff workaround on that path is to put real files inside the workspace. A submodule checkout at `llm-guidance/` is inside the workspace, and the symlink's target stays inside it.

`podverse-mcp` is an API tool server. An MCP server is the wrong store: the agent would have to call a tool, and rules would not be injected. Do not add a guidance MCP server.

Cursor team rules and a team plugin marketplace are a remote store. They apply across the whole team when required, which would cover repos this set leaves unwired, and a content edit waits on a push plus a refresh (marketplace auto-refresh is at most every 10 minutes; a running cloud agent keeps the plugin version it started with). User-level `~/.cursor` has the same scope problem. Do not use them.

`/Users/mitcheldowney/repos/pv/pv.code-workspace` is the current multi-root window, not the design. A multi-root window loads every root's always-on rules. Adding the store there, or treating that file as the way Podverse and MetaBoost share guidance, would also pull Podverse-only and MetaBoost-only rules into the same chat. Do not edit that workspace file. Opening the consumer repo is what loads the guidance, after `git submodule update --init --recursive`.

### Publish-before-local, weighed

A remotely hosted package or marketplace is not forbidden. It is the heavier form of the drawback the operator named: every edit waits on a publish before any local checkout sees it, and the publish would be easy to apply past the two day-one repos.

The submodule has a lighter form of the same drawback, and this plan accepts it:

- An edit to a file in a consumer's `llm-guidance/` working tree is visible in that Cursor window immediately, because the symlinks point at the working tree.
- The other consumer, another machine, and a worktree that is still on the recorded submodule commit see that edit only after the store commit is pushed and that consumer's submodule pointer moves.
- Adding or removing a shared file also needs the link script run in each consumer, and the new symlinks committed there. A body-only edit does not need new symlinks.

An outside-the-workspace sibling symlink would avoid the pointer bump and was the operator's simple picture. It is rejected because the SDK drops those skills. Two load modes (sibling for desktop, submodule for the runner) are rejected because a silent miss in one of them is worse than a pointer bump.

### Refuse when the store is absent

Adopt the refuse-if-absent behavior. The load-contract file lives in the consumer as a normal file, not a symlink, so it still loads when the submodule directory is empty. The agent stops until `llm-guidance/MARKER` is readable. It does not continue on repo-only guidance alone.

### Day-one scope

Wire Podverse and MetaBoost only. Do not wire PartyTime, boilerplate, metaboost-registry, metaboost.cc, k.podcastdj.com, podverse-ansible, or pv-nixos-flake. Do not name those excluded repos in the store README.

### GitHub visibility

The operator creates the GitHub repo as public. Write every file as if the repo were public. No secrets.

## Store layout

```text
llm-guidance/
  README.md
  MARKER
  link-into-consumer.sh
  test/link-into-consumer.sh
  rules/.gitkeep
  skills/.gitkeep
  prompts/.gitkeep
  hooks/.gitkeep
```

- `MARKER` is one line, `llm-guidance`, plus a newline. Nothing else.
- `rules/` holds flat `*.mdc` files only. No `llm-guidance-load.mdc` here. That contract stays in each consumer.
- `skills/<name>/SKILL.md` is one skill folder per skill, same shape as `.cursor/skills/<name>/SKILL.md`.
- `prompts/` holds flat prompt files.
- `hooks/` is reserved for a later org hook script. Do not add `hooks.json`. Neither consumer has `.cursor/hooks.json` today. A consumer hook entry is a later change, when the first org hook exists.
- `.cursorrules` and `.cursorignore` stay in each consumer. Each is one file per repo. This plan does not edit them.

## README.md

Write it for a person adding or editing a shared file. Include:

- The repo is shared Cursor guidance for Podverse and MetaBoost. Those are the wired consumers.
- Author a shared rule, skill, or prompt here. Repo-only guidance stays in that repo's `.cursor/`.
- Cursor loads this repo through the submodule path `llm-guidance/` and the symlinks `link-into-consumer.sh` creates. Run the script from the consumer repo root: `./llm-guidance/link-into-consumer.sh`.
- A body edit is a commit here, then a submodule pointer update in each wired consumer. A new or removed file also needs that script run in each wired consumer before the new symlinks are committed.
- A checkout of a consumer needs `git submodule update --init --recursive` before the marker file is present. A worktree does not do that on its own.
- Do not put secrets in this repo.

Do not document a second load path.

## link-into-consumer.sh

Bash, `set -euo pipefail`, executable. Run it with the consumer repo root as the working directory. The store directory is the directory that contains the script (`cd -P` on `dirname`).

Behavior:

1. Require a consumer `.cursor` directory. Otherwise exit 1 and say to run it from the consumer repo root.
2. Require `$STORE/MARKER`. Otherwise exit 1 and say the llm-guidance marker is missing.
3. Require the store path to be inside the consumer path (`$STORE` equals `$CONSUMER` plus a slash plus a relative path). Otherwise exit 1 and say llm-guidance must be inside this checkout. This keeps targets inside the workspace.
4. `mkdir -p .cursor/rules .cursor/skills .cursor/prompts`.
5. Let `store_rel` be the store path with the consumer prefix removed (`llm-guidance` when the submodule path is that name).
6. Link each `rules/*.mdc` except the basename `llm-guidance-load.mdc`:
   - Destination `.cursor/rules/<basename>`.
   - When the destination exists and is not a symlink, print `conflict: .cursor/rules/<basename>` and remember a conflict. Do not change the file.
   - Otherwise `ln -sfn "../../<store_rel>/rules/<basename>"` at that destination and print `link: .cursor/rules/<basename>`.
7. Link each `skills/<name>` directory that contains `SKILL.md`, the same way, to `.cursor/skills/<name>` with target `../../<store_rel>/skills/<name>`. Same conflict rule.
8. Link each regular file in `prompts/` except `.gitkeep`, the same way, to `.cursor/prompts/<basename>` with target `../../<store_rel>/prompts/<basename>`. Same conflict rule.
9. Remove stale symlinks. For each entry in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts`: if it is a symlink, `readlink` contains `llm-guidance`, and it is not one of the destinations this run linked or kept as a conflict, remove it and print `remove: <path>`. Do not remove a non-symlink.
10. Exit 1 if any conflict was recorded. Otherwise exit 0.

Use bash globs with `nullglob`. Do not follow nested directories. Do not edit `hooks.json`, `.cursorrules`, or `.cursorignore`. Comments in the script describe the guarantees above. Do not cite a plan.

## test/link-into-consumer.sh

Executable bash. Build a temp consumer and a temp store under `mktemp -d`. Copy `link-into-consumer.sh` into the temp store. Create the temp consumer's `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts`. Point the temp store at `<consumer>/llm-guidance` by placing the fixture there (a real directory, not a symlink out of the consumer).

Assert all of these, and exit 1 on the first miss:

1. With `MARKER`, `rules/alpha.mdc`, `skills/beta/SKILL.md`, and `prompts/gamma.md`, the script exits 0 and creates those three symlinks. `readlink` on each is the relative target the script specifies, and the target exists.
2. When `.cursor/rules/alpha.mdc` is a normal file with known text, the script exits 1, prints a conflict line, and leaves that text in place.
3. A symlink `.cursor/rules/old.mdc` whose target contains `llm-guidance` is removed when the store has no `old.mdc`.
4. With no `MARKER`, the script exits 1 and does not create a symlink.

Do not use a network call. Do not use Podverse or MetaBoost checkouts as the fixture.

## Git writes

The operator authorized this plan to run the commands below. That is the explicit request. Do not stop for a person to run them. Do not force-push. Do not open a pull request.

Write the files and run `git init -b develop` in `/Users/mitcheldowney/repos/pv/llm-guidance` when that directory is not already a git repo.

When `git ls-remote git@github.com:podverse/llm-guidance.git develop` already succeeds, do not run `gh repo create`. Commit and push only when the local `develop` commit is not already that remote commit.

Otherwise, from that directory:

```bash
git add MARKER README.md link-into-consumer.sh test/link-into-consumer.sh rules/.gitkeep skills/.gitkeep prompts/.gitkeep hooks/.gitkeep
git commit -m 'Add the shared Cursor guidance store.'
gh repo create podverse/llm-guidance --public --source=. --remote=origin --push
gh repo edit podverse/llm-guidance --default-branch develop
```

When `git ls-remote git@github.com:podverse/llm-guidance.git develop` succeeds, the plan is done. When it fails, stop with that error. Do not add a submodule. Plans 11 and 12 do that.

## Reuse

No UI component. The parity source is Cursor's root `.cursor/rules` and `.cursor/skills/<name>/SKILL.md` discovery. The store uses those file shapes so area B can move bodies without rewriting them.
