# Shared LLM guidance — execution order

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase edit disjoint files and run at the same time.

Every prompt is Cursor Grok 4.7, reasoning high. Fast stays off.

Prompts 10, 22, 40, and 43 run the git writes in `00-REQUEST.md`. The other prompts leave the tree uncommitted. No force push, pull request, or merge, and no push of Podverse or MetaBoost `develop`, `staging`, or `main`.

## Phase 1 — Store repo

- **10** `10-llm-guidance-store.md`. Runs after none.
- Owns `/Users/mitcheldowney/repos/pv/llm-guidance` only: `README.md`, `MARKER`, `link-into-consumer.sh`, `test/link-into-consumer.sh`, and the four `.gitkeep` files.
- Does not edit Podverse or MetaBoost.
- Creates public `github.com/podverse/llm-guidance`, commits, and pushes `develop`. `git ls-remote` must succeed before the phase is done.

## Phase 2 — Wire both consumers

Both run after 10. Different repos.

- **11** `11-podverse-load.md`. Podverse only: `.gitmodules`, the `llm-guidance` gitlink, `.cursor/rules/llm-guidance-load.mdc`, `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, `.cursor/skills/llm-cursor-source/SKILL.md`.
- **12** `12-metaboost-load.md`. MetaBoost only, branch `llm/guidance`: `.gitmodules`, the `llm-guidance` gitlink, `.cursor/rules/llm-guidance-load.mdc`.

## Phase 3 — First shared bodies and local docs

20 and 23 run after 11. 41 and 42 run after 12. No shared paths.

- **20** `20-shared-rules.md`. Podverse submodule `llm-guidance/rules/` for the clean-copy rule names, and the matching Podverse `.cursor/rules/` files (delete, then the link script). Does not edit `llm-guidance-load.mdc`, the contributor doc, `llm-cursor-source` skill, or `git-worktree-sibling`.
- **23** `23-podverse-guidance-remainder.md`. Podverse `.cursor/skills/git-worktree-sibling/SKILL.md` only. Finishes in this phase so phase 5's Podverse commit already includes it. It can sit beside 20. It does not sit beside 22, because 22's commit wants this edit already in the tree.
- **41** `41-metaboost-source-of-truth.md`. MetaBoost `.cursor/skills/llm-cursor-source/SKILL.md` and `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`.
- **42** `42-metaboost-cursorrules-plan-length.md`. MetaBoost `.cursorrules`, `.cursor/skills/global/SKILL.md`, `.cursor/skills/plan-files-convention/SKILL.md`.

## Phase 4 — Shared rule boundaries

- **21** `21-shared-rule-boundaries.md`. Runs after 20.
- Owns store rules `abcmemory-vocabulary.mdc`, `public-repo-no-secrets.mdc`, `operator-only-git-operations.mdc`, `llm-cursor-source.mdc`, the Podverse copies of those four names, and the three new `*-podverse.mdc` files.
- Does not edit the rules plan 20 moved.

## Phase 5 — Shared skills

- **22** `22-shared-skills.md`. Runs after 21.
- Owns the ten skill folders listed in that plan, under `llm-guidance/skills/` and the matching Podverse `.cursor/skills/` paths. Includes `abcagentoptimize/transcript_metrics.py`.
- Does not edit `git-worktree-sibling` or the rules from plans 20 and 21.
- Commits the store and pushes `llm-guidance` `develop`, then commits and pushes Podverse `feature/shared-org-guidance`. Stops without pushing when that is not the current branch.

## Phase 6 — MetaBoost drops shared copies

- **40** `40-metaboost-drop-shared-copies.md`. Runs after 12 and 22.
- MetaBoost only: the three remainder rule files, `single-readme` skill and rule, and deletes of the shared names plans 20–22 put in the store.
- Does not edit `.cursorrules`, the contributor doc, `llm-cursor-source` skill, or `git-worktree-sibling`.
- When the five store paths in the plan are missing, pushes `llm-guidance` `develop` from the Podverse checkout and fast-forwards the MetaBoost submodule. Those paths must be readable before any delete. Does not commit MetaBoost.

## Phase 7 — MetaBoost guidance that stays

- **43** `43-metaboost-local-guidance.md`. Runs after 12, 40, 41, and 42. Last prompt. Runs alone.
- Owns MetaBoost `.cursor/skills/git-worktree-sibling/SKILL.md` only.
- Commits and pushes MetaBoost `llm/guidance`. Stops without pushing when that is not the current branch. Does not commit the Podverse move of this set to `completed/`.
- Moves `.llm/plans/active/shared-org-guidance/` to `.llm/plans/completed/shared-org-guidance/`. Leaves the two offshoot reminder directories in `active/`.
- Ends with the cumulative verification: `bash test/link-into-consumer.sh` from `/Users/mitcheldowney/repos/pv/llm-guidance`, **Root** tab. No Podverse unit, API, Playwright, or Maestro run. Every plan's release scratchpad is none.

## Left out of this run

- R1, R2, R15: `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
- R16, R17, R33: `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`
- R18, R23, R24, R25: PartyTime stays unwired. No reminder file. No plans in block 30–39.
