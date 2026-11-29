**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# MetaBoost standing rules match Podverse on issues and plan length

Stop asking for a GitHub issue in MetaBoost `.cursorrules`, and drop the 300-line plan cap there and in the two local skills that still state it. The shared `plan-creation` rule has no length cap. Podverse's standing text is the replacement. Do not copy Podverse's mobile section into this file.

## Rows

R6, R7, R12, R21, R30

## Runs after

12

Plan 41 replaces the same 300-line sentence in `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`. This plan does not edit that doc. The two plans do not share a file.

## Files

All paths are in `/Users/mitcheldowney/repos/pv/metaboost`:

- .cursorrules
- .cursor/skills/global/SKILL.md
- .cursor/skills/plan-files-convention/SKILL.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Where to write

Edit `/Users/mitcheldowney/repos/pv/metaboost` on `llm/guidance`. When that branch does not exist, stop and report that plan 12 has not created it.

Do not edit the Podverse tree. Do not edit the store. Do not edit `.cursor/rules/llm-guidance-load.mdc`. Do not add a load pointer, a submodule sentence, or the words `llm-guidance` to `.cursorrules`. Plan 12 did not add a pointer, and the load contract stays `.cursor/rules/llm-guidance-load.mdc`. Do not commit, push, or run `gh`. Do not wire PartyTime. Do not edit the offshoot reminder files.

Do not add a comment that names a plan.

## GitHub issue

In `.cursorrules` under `### Context Gathering`, the ask-first list is only `"What's the goal?"`. Delete the `"GitHub issue?"` bullet. Delete the whole `### Issue Linking` section, including `Ask once at start: "Related GitHub issue?"`.

After the ask-first list, add this sentence, which is the Podverse line:

Do **not** ask for a GitHub issue as part of the LLM process.

Do not add a `plan-github-issue` rule. MetaBoost has no such rule. The shared `operator-only-git-operations` body already says `gh issue create` is not allowed unless a rule in this repo says so.

## Plan length

Replace `## PLAN MANAGEMENT` in `.cursorrules` with:

```markdown
## PLAN MANAGEMENT

Plans live in `.llm/plans/active/` (not `.cursor/plans/`).

**One change per plan.** A plan holds one coherent change one agent can finish. Split it when it
holds changes that could ship separately, or when its files span unrelated areas. Never trim a
plan to hit a length. Past about 500 lines, check whether it is really two changes; that is a
check, not a stop. `00-*` index files have no length limit.

File layout (`00-EXECUTION-ORDER.md`, `COPY-PASTA.md`) is **plan-files-convention**.
```

Leave every other `.cursorrules` section as it is, including `@metaboost/ui`, `commands-from-metaboost-root`, and the `E2E_API_GATE_MODE` bullets. Those apply only to this repo.

In `.cursor/skills/global/SKILL.md`, under `## Plan Management`, replace the bullet `**300 line limit** per plan. Split into sub-plans in the same directory if larger.` with:

- **One change per plan.** Split a plan that holds changes that could ship separately. Past about 500 lines, check whether it is two changes. That is a check, not a stop. Do not trim a plan to hit a length. `00-*` index files have no length limit.

Do not rewrite the rest of that skill. Its app list and package scope stay MetaBoost's.

In `.cursor/skills/plan-files-convention/SKILL.md`, replace the sentence `Plans stay under ~300 lines each; split into part files (e.g. `22-part-1-dashboard.md`) if a topic grows.` with:

Past about 500 lines, check whether the file is two changes. That is a check, not a stop. Do not trim a plan to hit a length. `00-*` index files have no length limit. Split a topic that is two changes into part files (for example `22-part-1-dashboard.md`).

Leave the rest of that skill, including `00-EXECUTION-ORDER.md` and `COPY-PASTA.md`.

Plan 40 deletes `.cursor/rules/plan-creation.mdc`. The store copy has no 300-line sentence. Do not put the cap back into that store file.

## Reuse

The plan-length paragraph is the Podverse `.cursorrules` `## PLAN MANAGEMENT` section, plus one MetaBoost sentence that names **plan-files-convention**. The GitHub-issue sentence is the Podverse `.cursorrules` line. No other Podverse `.cursorrules` section is copied.
