**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Podverse guidance that stays

Add the submodule init line to the Podverse worktree skill. Leave every other Podverse-only guidance file where it is. Plans 20–22 already moved the shared bodies and wrote the Podverse remainder rules.

## Rows

R6, R21, R30

## Runs after

11

This plan does not edit the store. It can run beside plans 20–22. It does not edit `git-worktree-sibling` in MetaBoost. Area D adds the same sentence there when it edits that skill.

## Files

- .cursor/skills/git-worktree-sibling/SKILL.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Worktree submodule

In `.cursor/skills/git-worktree-sibling/SKILL.md`, under `## Create a worktree`, after the first `git worktree add` example, add this paragraph and command. Do not rename the section. Do not change the `podverse_<branch_slug>` paths.

A new worktree does not populate the llm-guidance submodule. From the new worktree root, before agent work in that window:

```bash
git submodule update --init --recursive
```

Add the same paragraph and command under `## Plan sets in a worktree`, after the block 1 `git worktree add` command. Do not add it under `## Remove a worktree`.

Do not move this skill. Do not edit MetaBoost. Do not commit.

## Files that stay Podverse-only

Do not edit these in this plan. A symlink must not replace them.

- `.cursorrules`. Plan 11 did not add a load pointer. Do not add one. The load contract is `.cursor/rules/llm-guidance-load.mdc`, and that file stays a normal file.
- `.cursorignore`. Podverse ignores mobile build output. MetaBoost's file ignores a different path. They stay separate.
- `.cursor/prompts/**`, including `CURSOR-PROMPTS.md` and the v4 migration prompts. MetaBoost's prompt index does not list those prompts. No prompt moves.
- `.cursor/hooks/CURSOR-HOOKS.md` and `.cursor/hooks/.gitkeep`. The text matches MetaBoost. The store's `hooks/` directory is reserved and this set does not put a body there, so the readme stays in each repo.
- `.cursor/skills/CURSOR-SKILLS.md`. The link script only links a skill folder that contains `SKILL.md`. This index stays in each repo.
- `.cursor/rules/llm-guidance-load.mdc`.
- `AGENTS.md`. It still says authoritative guidance lives under `.cursor/` and `.cursorrules`. Do not open it for this sentence.
- Every Podverse rule and skill that plans 20–22 do not move. That includes mobile, playback, v4, podcast, and the Podverse-only abc skills. `commands-from-monorepo-root.mdc` stays. MetaBoost's pair is `commands-from-metaboost-root.mdc`, which area D keeps.

Plan 21's remainder rules stay normal files:

- `.cursor/rules/abcmemory-vocabulary-podverse.mdc`
- `.cursor/rules/public-repo-no-secrets-podverse.mdc`
- `.cursor/rules/operator-only-git-operations-podverse.mdc`

## Reuse

No shared component. The sentence matches plan 10: a worktree does not run `git submodule update` on its own.
