**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# MetaBoost source of truth matches the shared load policy

Update the MetaBoost `llm-cursor-source` skill and the MetaBoost contributor doc so they match the policy plan 11 wrote for Podverse and the store rule plan 21 wrote. Drop the 300-line plan cap from the contributor doc. Do not rewrite the store rule. Plan 40 deletes the local `llm-cursor-source.mdc` so the link script can replace it with that store rule.

## Rows

R4, R6, R21

## Runs after

12

This plan does not wait on plan 40. It does not edit `.cursor/rules/llm-cursor-source.mdc`. When that path is still a normal file, leave it for plan 40. When it is already a symlink into `llm-guidance`, leave the symlink.

## Files

All paths are in `/Users/mitcheldowney/repos/pv/metaboost`:

- .cursor/skills/llm-cursor-source/SKILL.md
- docs/development/llm/DOCS-DEVELOPMENT-LLM.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Where to write

Edit `/Users/mitcheldowney/repos/pv/metaboost` on `llm/guidance`. When that branch does not exist, stop and report that plan 12 has not created it.

Do not edit the Podverse tree. Do not edit `llm-guidance/rules/llm-cursor-source.mdc`, `MARKER`, `link-into-consumer.sh`, `.cursor/rules/llm-guidance-load.mdc`, or Podverse `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`. Do not edit `.cursorrules`. Do not commit, push, or run `gh`. Do not wire PartyTime. Do not edit the offshoot reminder files.

Do not add a comment that names a plan or says a file was moved. Keep the skill `name` and the one blank line after the frontmatter.

## Skill

In `.cursor/skills/llm-cursor-source/SKILL.md`, add this section after `## What to commit`. Keep the existing path list as the repo-only authoring paths. Keep the `.llm/exports/` prohibition and the operator-directory-docs sentence.

```markdown
## Shared LLM guidance

Shared LLM guidance is the `llm-guidance` submodule. Author those rules, skills, and prompts in that repo.

This checkout loads them through symlinks in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts` that `llm-guidance/link-into-consumer.sh` creates.

A clone or worktree needs `git submodule update --init --recursive` before `llm-guidance/MARKER` is present. There is no generated copy of the shared files.

A body edit is a commit in llm-guidance and a submodule pointer update here. A new or removed shared file also needs `./llm-guidance/link-into-consumer.sh` from this repo root, and the symlink change committed here.

`.cursor/rules/llm-guidance-load.mdc` stays a normal file in this repo.
```

In `## When .cursor changes`, keep the `llm/<kebab-name>` branch bullet. Replace the bullet that says to edit `.cursor` paths and commit them like any other source with two bullets:

- A repo-only guidance edit is a commit of the repo-only paths in `## What to commit`.
- A shared guidance edit is a commit in the llm-guidance repo and a submodule pointer update here. When the shared file list changed, also commit the symlink change from `./llm-guidance/link-into-consumer.sh`.

Leave `## Skill file hygiene` and `## Contributor policy` in place. The contributor link stays.

## Contributor doc

In `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, keep the existing source-of-truth list for repo-only guidance. After `## Source of truth`, add a `## Shared LLM guidance` section with these facts, in doc form:

- Shared LLM guidance is the `llm-guidance` submodule. Author those rules, skills, and prompts in that repo.
- This checkout loads them through symlinks in `.cursor/rules`, `.cursor/skills`, and `.cursor/prompts` that `llm-guidance/link-into-consumer.sh` creates.
- A clone or worktree needs `git submodule update --init --recursive` before `llm-guidance/MARKER` is present. There is no generated copy of the shared files.
- A body edit is a commit in llm-guidance and a submodule pointer update here. A new or removed shared file also needs `./llm-guidance/link-into-consumer.sh` from this repo root, and the symlink change committed here.
- `.cursor/rules/llm-guidance-load.mdc` stays a normal file in this repo.

In `## What to commit`, add that a shared-guidance change includes the llm-guidance commit and this repo's submodule pointer (and new symlinks when the file list changed). Do not tell the reader to commit only `.cursor/` for that kind of change.

In the Plans bullet, replace the sentence `Keep individual plan files under 300 lines.` with: Past about 500 lines, check whether a plan is two changes. That is a check, not a stop. Do not trim a plan to hit a length. `00-*` index files have no length limit.

Leave the rest of that bullet, including **plan-execution-completion-tracking** and **plan-files-convention**. Leave `## Branch naming` as it is, including the `llm/<kebab-name>` section. Leave the `.llm/exports/` prohibition.

## Reuse

The section text matches plan 11's Podverse skill and contributor doc. The store rule `llm-guidance/rules/llm-cursor-source.mdc` is the always-on form of the same facts. This plan does not rewrite that rule.
