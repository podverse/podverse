**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Podverse loads LLM guidance

Point the Podverse checkout at the `llm-guidance` submodule and add the load contract. The mechanism is decided in `10-llm-guidance-store.md`. Follow it. Do not move or rewrite existing skill, rule, prompt, or hook bodies.

## Rows

R10, R20, R26

## Runs after

10

The GitHub repo `git@github.com:podverse/llm-guidance.git` branch `develop` must already exist. When `git ls-remote git@github.com:podverse/llm-guidance.git develop` fails, stop and report that plan 10 has not published `develop`. Do not invent a different remote. Do not create the GitHub repo from this plan.

## Files

- .gitmodules
- llm-guidance
- .cursor/rules/llm-guidance-load.mdc
- docs/development/llm/DOCS-DEVELOPMENT-LLM.md
- .cursor/skills/llm-cursor-source/SKILL.md

`llm-guidance` is a gitlink, not a copied tree. The link script creates no symlinks while the store has no rules, skills, or prompts. Do not add placeholder symlinks.

## Tests

none. The link script test is in plan 10. This plan does not change an app.

## Release scratchpad

none. Agent guidance is outside the scratchpad.

## Issue

none

## Decisions

none. The load mechanism, the repo name, the refuse rule, and the pointer-bump tradeoff are in `10-llm-guidance-store.md`.

## Work in this checkout

Edit the Podverse worktree this plan set is already using. Do not create another branch. Do not commit, push, or run `gh`. Do not edit `.cursorrules`, `.cursorignore`, `.cursor/hooks.json`, or `org-shared/org.code-workspace`. Do not set `submodule.recurse` or change git config.

## Submodule

From the Podverse repo root:

```bash
git submodule add -b develop ../llm-guidance.git llm-guidance
./llm-guidance/link-into-consumer.sh
```

The relative URL `../llm-guidance.git` resolves against this repo's remote to `git@github.com:podverse/llm-guidance.git`. Do not commit an absolute filesystem path.

When `.gitmodules` or the gitlink already point at that remote and branch, leave them and run the link script only.

Confirm `llm-guidance/MARKER` is readable after the add. Confirm the script exits 0.

Do not add `llm-guidance/` to `.cursorignore` or `.gitignore`. Cursor has to read the submodule.

## Load contract

Create `.cursor/rules/llm-guidance-load.mdc` as a normal file. The link script must not replace it, and a later plan must not turn it into a symlink. The contract has to load when the submodule is missing.

Use this text. Do not cite a plan in the file. The inner fences are part of the file.

````markdown
---
description: Shared LLM guidance must be present before any work in this checkout
alwaysApply: true
---

# LLM guidance load

Shared LLM guidance is the git submodule at `llm-guidance/` in this repo. Cursor loads those rules, skills, and prompts through symlinks in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts`. This file stays a normal file in this repo so it still loads when the submodule is absent.

Before other work, read `llm-guidance/MARKER`.

When that file is missing, stop. Tell the operator to run this from the repo root:

```bash
git submodule update --init --recursive
```

Do not plan, edit, or answer the task until `llm-guidance/MARKER` is readable.

When a symlink under `.cursor/rules`, `.cursor/skills`, or `.cursor/prompts` points at `llm-guidance/` and the target is missing, stop. Tell the operator to run this from the repo root:

```bash
./llm-guidance/link-into-consumer.sh
```

Repo-only guidance stays as normal files in this repo. Edit a shared file in the llm-guidance repo, then move this repo's submodule pointer to that commit. Opening this repo is what loads the guidance.
````

## Contributor doc

In `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, keep the existing source-of-truth list for repo-only guidance. Add a short section after `## Source of truth` with these facts:

- Shared LLM guidance is the `llm-guidance` submodule. Author those rules, skills, and prompts in that repo.
- This checkout loads them through symlinks in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts` that `llm-guidance/link-into-consumer.sh` creates.
- A clone or worktree needs `git submodule update --init --recursive` before `llm-guidance/MARKER` is present. There is no generated copy of the shared files.
- A body edit is a commit in llm-guidance and a submodule pointer update here. A new or removed shared file also needs `./llm-guidance/link-into-consumer.sh` from this repo root, and the symlink change committed here.
- `.cursor/rules/llm-guidance-load.mdc` stays a normal file in this repo.

In `## What to commit`, add that a shared-guidance change includes the llm-guidance commit and this repo's submodule pointer (and new symlinks when the file list changed). Do not tell the reader to commit only `.cursor/` for that kind of change.

Leave the `llm/<kebab-name>` branch section as it is.

## Skill

In `.cursor/skills/llm-cursor-source/SKILL.md`, add a `## Shared LLM guidance` section after `## What to commit`. State the same facts as the doc section above, in skill form. Keep the existing path list as the repo-only authoring paths. Keep the skill `name` and the one blank line after the frontmatter.

Area B owns `.cursor/rules/llm-cursor-source.mdc` and updates it to match this section. This plan does not edit that rule.

## Reuse

No UI component. The load contract is new text. The doc and the skill gain a section; their existing sentences stay.
