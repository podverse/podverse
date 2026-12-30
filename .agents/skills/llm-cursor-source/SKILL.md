---
name: llm-cursor-source
description: Use when adding or editing Podverse skills, rules, .cursorrules, or .cursorignore.
---

# LLM / Cursor source of truth

## What to commit

Only these paths define repo-only guidance for this repo:

- `.agents/skills/**`
- `.cursor/rules/**`
- `.cursor/prompts/**`
- `.cursor/hooks/**` and `.cursor/hooks.json` (when present)
- `.cursorrules` (repo root)
- `.cursorignore` (repo root) — path-level ignores for Cursor

Do not commit ad-hoc skill or rule trees under `.github/` or other paths outside `.cursor/`.

Operator directory docs (`CURSOR-*.md`, `LLM-*.md`) describe folders for humans; they are not a second source of agent rules.

## Shared LLM guidance

Shared LLM guidance is the `org-shared` submodule. Author those rules, skills, and prompts in
that repo, under `llm/`.

This checkout loads them through symlinks in `.cursor/rules`, `.agents/skills`, and
`.cursor/prompts`. Those symlinks are already committed. After a clone, in each new worktree,
and after a `git pull` or branch checkout that changes the recorded `org-shared` commit,
run this from the repo root:

```bash
git submodule update --init --recursive
```

A pull updates the recorded commit and leaves the `org-shared/` folder on the previous
commit. `git pull --recurse-submodules` updates the record and the folder together. The
command checks out the commit this repo records. Leave `--remote` off. `--remote` checks out
the tip of `main`.

`org-shared/llm/MARKER` should then be readable. `git submodule status` prints a leading space
when the folder matches the record. There is no generated copy of the shared files.

`./org-shared/llm/link-into-consumer.sh` is for a shared file that was added or removed. Run it
from this repo root after the marker is readable, and commit the symlink changes here with the
submodule pointer. A body edit is a commit in org-shared and a submodule pointer update here.

`org-shared/llm/test/link-into-consumer.sh` checks the linker in a temporary directory. It leaves
this checkout unchanged.

`.cursor/rules/org-shared-load.mdc` stays a normal file in this repo.

## When `.cursor` changes

- Edit skills, rules, prompts, hooks, `.cursorrules`, and (when needed) `.cursorignore`, then commit them like any other source.
- Do not add duplicate guidance elsewhere; keep one source of truth under `.cursor/`.
- Name the branch per **branch-naming**. An LLM-only change uses `llm/<slug>`. See [DOCS-DEVELOPMENT-LLM.md](/docs/development/llm/DOCS-DEVELOPMENT-LLM.md) § Branch naming.

## After editing guidance

After editing any always-on guidance, skill, rule, `AGENTS.md`, or opencode instructions, run
`node org-shared/agent-tools/guidance-inventory/check.mjs --name podverse` and fix byte-budget
or other check failures in the same change. Keep always-on guidance within the 4096-byte
Podverse budget. See **response-ending-make-verify** § Completion health check.

## Skill file hygiene

- Skill frontmatter `name` should match the skill folder name.
- Keep exactly one blank line between closing frontmatter (`---`) and body content.

## Contributor policy

Overview and plans:

- [docs/development/llm/DOCS-DEVELOPMENT-LLM.md](/docs/development/llm/DOCS-DEVELOPMENT-LLM.md)
