**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# MetaBoost loads LLM guidance

Point the MetaBoost checkout at the same `llm-guidance` submodule and add the same load contract Podverse uses. The mechanism is decided in `10-llm-guidance-store.md`. Follow it. Do not move or rewrite existing skill, rule, prompt, or hook bodies. Do not edit the Podverse tree.

## Rows

R10, R20, R26

## Runs after

10

The GitHub repo `git@github.com:podverse/llm-guidance.git` branch `develop` must already exist. When `git ls-remote git@github.com:podverse/llm-guidance.git develop` fails, stop and report that plan 10 has not published `develop`. Do not invent a different remote. Do not create the GitHub repo from this plan.

This plan does not wait on plan 11. The load-contract text is copied here so both consumers can be wired at the same time.

## Files

All paths are in `/Users/mitcheldowney/repos/pv/metaboost`:

- .gitmodules
- llm-guidance
- .cursor/rules/llm-guidance-load.mdc

`llm-guidance` is a gitlink. The link script creates no symlinks while the store has no rules, skills, or prompts. Do not add placeholder symlinks.

## Tests

none. The link script test is in plan 10. This plan does not change an app.

## Release scratchpad

none. Agent guidance is outside the scratchpad.

## Issue

none

## Decisions

none. The load mechanism, the repo name, the refuse rule, and the pointer-bump tradeoff are in `10-llm-guidance-store.md`.

## Branch

MetaBoost's primary checkout is `/Users/mitcheldowney/repos/pv/metaboost`, on `develop` with a clean tree when this plan was written. Create `llm/guidance` from `develop` and edit there. When that branch already exists, check it out. Do not commit, push, or run `gh`. Do not edit `.cursorrules`, `.cursorignore`, `.cursor/hooks.json`, MetaBoost `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, or MetaBoost `.cursor/skills/llm-cursor-source/SKILL.md`. Do not set `submodule.recurse` or change git config. Do not edit `org-shared/org.code-workspace`.

Area D updates the MetaBoost skill, the matching rule, and the MetaBoost contributor doc so they match the Podverse policy plan 11 writes. This plan does not do that.

## Submodule

From the MetaBoost repo root, on `llm/guidance`:

```bash
git submodule add -b develop ../llm-guidance.git llm-guidance
./llm-guidance/link-into-consumer.sh
```

The relative URL `../llm-guidance.git` resolves against MetaBoost's remote to `git@github.com:podverse/llm-guidance.git`. Do not commit an absolute filesystem path.

When `.gitmodules` or the gitlink already point at that remote and branch, leave them and run the link script only.

Confirm `llm-guidance/MARKER` is readable after the add. Confirm the script exits 0.

Do not add `llm-guidance/` to `.cursorignore` or `.gitignore`.

## Load contract

Create `.cursor/rules/llm-guidance-load.mdc` as a normal file. Use this text. It matches plan 11. Do not cite a plan in the file. The inner fences are part of the file.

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

## Reuse

Same submodule remote, branch, path, link script, and contract text as Podverse plan 11. MetaBoost-only guidance stays in MetaBoost as normal files. This plan does not decide which of those files move.
