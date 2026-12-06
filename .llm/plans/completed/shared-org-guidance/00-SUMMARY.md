# Shared LLM guidance

Planning set for standing up shared LLM guidance and pointing Podverse and MetaBoost at it.
The MetaBoost practice sweep and the CI, deployment, and publishing alignment are later sets.
PartyTime is an evaluation, not a day-one consumer.

## Requirement ledger

- **R1** (later) "create plans for that we can run from the command line to basically dust off the MetaBoost application" — Plan: `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
- **R2** (later) "bring it into alignment with the Podverse monorepo" — Plan: `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
- **R3** (area B, area D) "there are general practices that we want the two repos to resemble each other in the way they handle things" — Plan: 20, 21, 22, 40
- **R4** (area B, area D) "have a shared skills and whatever you would call ABC memory guidance" — Plan: 20, 21, 22, 40, 41
- **R5** (area A) "start moving those things to a separate repo so that they are consistently shared between projects like Podverse and MetaBoost by our organization" — Plan: 10
- **R6** (area B, area D) "Each repo will also, however, need its own guidance, which only applies to that repo." — Plan: 21, 23, 41, 42, 43
- **R7** (area B, area D) "We want to prevent duplication and inconsistency between these repos as much as possible." — Plan: 20, 21, 22, 40, 42
- **R8** (area A) "We use Cursor as our development platform." — Plan: 10
- **R9** (area A) "create a new repo, perhaps named Podverse-LLM or something similar" — Plan: 10
- **R10** (area A) "always have this in our Cursor workspaces whenever we work on Podverse or MetaBoost" — Plan: 11, 12
- **R11** (area A) "an MCP server or if there is a better solution that is recommended for sharing resources like this between LLM-driven projects" — Plan: 10
- **R12** (area B, area D) "if there are conflicting rules and guidance between Podverse and MetaBoost, we want to lean on Podverse as being the authority on how things should be handled going forward with MetaBoost" — Plan: 20, 21, 22, 40, 42
- **R13** (area A) "make recommendations on how to best proceed forward with what is simple and yet the most reliable way to handle this" — Plan: 10
- **R14** (area A) "create a shared resource of some kind, whether it be a repo or for LLM info or MCP server or something that is specifically designed for this purpose" — Plan: 10
- **R15** (later) "separately, after that has been implemented and the guidance has been shared and we are set up and ready to go, then, separately, I would like us to perform a deep sweep through the MetaBoost repo and make sure that it is aligned with the latest practices." — Plan: `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
- **R16** (later) "our deployment and publishing in continuous integration. We generally seek alignment between Podverse and MetaBoost." — Plan: `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`
- **R17** (later) "ideas for how we can bring that alignment as best as possible" — Plan: `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`
- **R18** (area C) "there may potentially be some shared patterns that we want between that as well" — PartyTime. Plan: none. PartyTime stays unwired. No reminder file.
- **R19** (area A) "standing up the shared guidance" — Plan: 10
- **R20** (area A) "pointing Podverse and MetaBoost at it" — Plan: 11, 12
- **R21** (area B, area D) "which guidance stays inside each repo" — Plan: 21, 23, 41, 42, 43
- **R22** (area A) "Day-one consumers are Podverse and MetaBoost only." — Plan: 10
- **R23** (area C) "PartyTime is an evaluation, not a day-one consumer." — Plan: none. PartyTime stays unwired. No reminder file.
- **R24** (area C) "Shared guidance and shared CI are both in scope for that evaluation." — Plan: none. PartyTime stays unwired. No reminder file.
- **R25** (area C) "If sharing with PartyTime is worthwhile, write one more bare reminder, same shape as the two above" / "If sharing with PartyTime is not worthwhile, do not write that file. Say why in the area step's final message" — Plan: none. PartyTime stays unwired. No reminder file.
- **R26** (area A) "Podverse and MetaBoost would have as one of its guidance that the agent should refuse to proceed if the guidance is not present from the sibling repo." — Plan: 11, 12
- **R27** (area A) "The sibling repo, the refuse-if-absent rule, and a remotely hosted store are hypotheses. None of them is chosen." "I am unsure if a sibling repo is even a good idea, but that is the simple idea I had in my head." — Plan: 10
- **R28** (area A) "Record it under ## Decisions so the review step stops for the operator before Assemble writes implementation prompts." — Plan: 10
- **R29** (area A) "A mechanism that requires a publish before local checkouts pick up a guidance edit is a drawback the operator already named. Weigh it. Do not treat it as forbidden." — Plan: 10
- **R30** (area B, area D) "Podverse wins where both repos have the same kind of practice. Guidance that applies to only one repo stays in that repo." — Plan: 20, 21, 22, 23, 40, 42, 43
- **R31** (area A) "Boilerplate, metaboost-registry, metaboost.cc, k.podcastdj.com, podverse-ansible, and pv-nixos-flake are out of this set." — Plan: 10
- **R32** (area A) "We should only use Grok 4.7." "For this set and its offshoots, the only model is Cursor Grok 4.7, reasoning high." — Plan: 10. Every implementation prompt uses that model and reasoning high.
- **R33** (later) "MetaBoost-only publish paths stay MetaBoost-only unless the recommendation shows they are the same kind of practice as Podverse." — Plan: `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`

## Areas

### A — Load mechanism

- Rows: R5, R8, R9, R10, R11, R13, R14, R19, R20, R22, R26, R27, R28, R29, R31, R32
- Starts from: Podverse `.cursor/skills/llm-cursor-source/SKILL.md`, `.cursorrules`, `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, `scripts/abcplan/run.sh`; MetaBoost checkout `/Users/mitcheldowney/repos/pv/metaboost` (`.cursorrules`, `.cursor/`). `podverse-mcp` is an API tool server, not a guidance store. `org-shared/org.code-workspace` is the current multi-root workspace, not a chosen design.
- Depends on: no other area
- Shares files with: area B and area D, only for the shared store and any load-contract text this area adds. This area chooses the mechanism and plans the store container plus how each day-one repo loads it. It does not move or rewrite existing skill, rule, prompt, or hook bodies. Prefer a new load-contract file so Podverse `.cursorrules` stays with area B and MetaBoost `.cursorrules` stays with area D. If a plan does edit `.cursorrules`, limit that edit to the load pointer and name the file in `## Files`.
- Plan number block: 10–19
- Wave: 1
- Planning step: 02

### B — Shared set and Podverse boundary

- Rows: R3, R4, R6, R7, R12, R21, R30
- Starts from: today's Podverse `.cursor/` (128 rules, 106 skills) and a name comparison with MetaBoost `.cursor/` (41 rules, 91 skills; 35 rule names and 59 skill names already match). Read area A's plans in block 10–19 before naming destination paths.
- Depends on: area A
- Shares files with: area A (shared store container, and Podverse `.cursorrules` only if A added a load pointer). This area writes the shared guidance bodies and the Podverse-only remainder. It does not edit MetaBoost. It does not edit `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, `.cursor/skills/llm-cursor-source/SKILL.md`, or the load-contract file A adds. Where this area and area D both cover a row, this area chooses the shared body (Podverse wins on the same kind of practice) and area D applies that choice in MetaBoost.
- Plan number block: 20–29
- Wave: 2
- Planning step: 03

### C — PartyTime evaluation

- Rows: R18, R23, R24, R25
- Starts from: PartyTime checkout `/Users/mitcheldowney/repos/pv/partytime` (three rules, no skills, one workflow `.github/workflows/main.yml`) and area A's plans in block 10–19.
- Depends on: area A
- Shares files with: none. Day-one wiring stays in areas A, B, and D. This area writes no numbered implementation plan. If sharing guidance or CI is worthwhile, the only file is `.llm/plans/active/partytime-shared-patterns/00-REQUEST.md`. Plan block 30–39 stays empty on purpose.
- Plan number block: 30–39
- Wave: 2
- Planning step: 04

### D — MetaBoost boundary

- Rows: R3, R4, R6, R7, R12, R21, R30
- Starts from: MetaBoost `.cursor/` at `/Users/mitcheldowney/repos/pv/metaboost`, area A's plans in block 10–19, and area B's plans in block 20–29.
- Depends on: area A, area B
- Shares files with: area A (load-contract pointer only, leave that text alone) and area B (shared store bodies). This area edits MetaBoost guidance and may add a shared-store body only when a MetaBoost practice should become org-wide and Podverse has no equivalent. That addition is a `## Decisions` item. It does not edit Podverse trees.
- Plan number block: 40–49
- Wave: 3
- Planning step: 05

## Waves

- Wave 1: area A (step 02). No dependency.
- Wave 2: area B (step 03) and area C (step 04), both depending on step 02 only. They do not depend on each other.
- Wave 3: area D (step 05), depending on steps 02 and 03. It does not depend on step 04.

Area D is a later wave because its plans follow area B's shared-set file list. Area B and area C are a later wave because they follow the mechanism area A specifies. Splitting Podverse and MetaBoost keeps each planning agent on one repo's guidance tree.

## File split

- Area A: shared-store container, Podverse and MetaBoost load contract, `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, `.cursor/skills/llm-cursor-source/SKILL.md`.
- Area B: shared guidance bodies, Podverse `.cursor/skills/`, `.cursor/rules/` except A's new load-contract file, `.cursor/prompts/`, `.cursor/hooks/`, `.cursor/hooks.json`, `.cursorignore`, and Podverse `.cursorrules` apart from A's pointer.
- Area C: optional `.llm/plans/active/partytime-shared-patterns/00-REQUEST.md` only.
- Area D: MetaBoost `.cursor/` guidance bodies, MetaBoost `.cursorrules` apart from A's pointer, MetaBoost `.cursorignore`, and a shared-store addition only for the org-wide case above.

## Rows without a numbered plan

Close leaves these rows off numbered plans. Set Plan to the reminder path. Do not report a missing plan for them.

- R1, R2, R15: `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md` (step 01 wrote this reminder)
- R16, R17, R33: `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md` (step 01 wrote this reminder)
- R18, R23, R24, R25: none. Step 04 left PartyTime unwired. No `.llm/plans/active/partytime-shared-patterns/00-REQUEST.md`. Its rules, `AGENTS.md`, workflow, npm release script, Dockerfile, and dev shell stay in that repo. No numbered plan in block 30–39.

R32 is the model lock. Area A's plan lists it. Every numbered plan and every implementation prompt still uses Cursor Grok 4.7, reasoning high. Fast stays off. Close rewrites any other model line to that.

## Order

- Model lock for this set and its offshoots: "We should only use Grok 4.7." Planning steps, area steps, numbered-plan opening lines, and implementation prompts use only Cursor Grok 4.7, reasoning high. Fast stays off.
- ## Issue is none. This set is agent guidance. Do not run `gh issue create`.
- Do not write numbered implementation plans for the MetaBoost practice sweep, for deployment and publishing and CI alignment, or for PartyTime.
- Later steps leave the reminder files in place.
- Completed MetaBoost alignment sets under `.llm/plans/completed/` are history. Start from today's trees.
- Abcmemory is `.cursor/skills/`, `.cursor/rules/`, `.cursor/prompts/`, `.cursor/hooks/`, `.cursor/hooks.json`, `.cursorrules`, and `.cursorignore`. `.llm/` is not abcmemory.
- First planning-pass review accepted the decisions below. The llm-guidance GitHub repo is public. No second pass.
- This run's git writes are in `00-REQUEST.md` under `### Git writes for this run`. Prompts 10, 22, 40, and 43 run them. No force push, pull request, or merge, and no push of Podverse or MetaBoost `develop`, `staging`, or `main`.
- PartyTime stays unwired. No `partytime-shared-patterns` reminder.
- Implementation phases are in `00-EXECUTION-ORDER.md` and `COPY-PASTA.md`. Every prompt is Cursor Grok 4.7, reasoning high.

## Offshoot reminders

Step 01 wrote these. Step 04 did not add `partytime-shared-patterns`.

- `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
- `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`

## Decisions to review

Accepted in the first planning-pass review. Recorded in `00-REQUEST.md` under `### Review of the first planning pass`.

- **Step 02, plan 10.** Store and name. A new repo `llm-guidance` (`github.com/podverse/llm-guidance`, branch `develop`). Alternative: keep a second copy of the shared files in each repo.
- **Step 02, plan 10.** How a checkout loads it. Submodule at `llm-guidance/` plus one symlink per rule file, skill folder, and prompt. Alternative: a sibling checkout outside the repo, with no pointer bump.
- **Step 02, plans 10, 11, and 12.** Missing store. The agent stops until `llm-guidance/MARKER` is readable. Alternative: continue with repo-only guidance. Chosen in plan 10, carried out in plans 11 and 12.
- **Step 02, plan 10.** When the other checkout sees an edit. Immediately in the working tree you edited; the other consumer sees it after the submodule pointer moves. Alternative: a marketplace or package publish before any local checkout updates.
- **Step 02, plan 10.** Visibility. The operator creates the GitHub repo public. Contents are written as if public either way.
- **Step 03, plans 20 and 22.** Which same-name files move. A file moves when the Podverse text is true in both repos after the listed edits. Files whose paths, schema numbers, or command catalogs differ stay in each repo. Alternative: move every same-name file as the Podverse text.
- **Step 03, plans 20 and 22.** Package scope in a shared file. Shared text says `packages/<dir>` (and `@scope` in the config sample), not `@podverse/`. Alternative: leave `@podverse/` in the shared file.
- **Step 03, plan 21.** Vocabulary and secrets. The shared vocabulary keeps the definition, `next`, `r`, `abcdeploysteps`, and `abcagentoptimize`. Podverse-only commands, the legacy app, livestreams, the rehearsal account, and mobile signing stay in Podverse files. Alternative: share those sections.
- **Step 03, plan 23.** Hook readme. `.cursor/hooks/CURSOR-HOOKS.md` stays in each repo. The store `hooks/` directory stays empty. Alternative: put that readme in the store.
- **Step 04, no numbered plan.** Leave PartyTime unwired. Keep its three rules, `AGENTS.md`, workflow, npm release script, Dockerfile, and dev shell in that repo. Alternative: write the reminder so a later set adds PartyTime as a third `llm-guidance` consumer and aligns `.github/workflows/main.yml` with Podverse CI.
- **Step 05, plan 43.** No store additions. MetaBoost-only rules and skills stay in MetaBoost. Alternative: copy the general UI and accessibility skills into the store because Podverse has no file of that name. Those bodies name MetaBoost helpers, catalogs, or paths, or they would load a practice Podverse has not adopted.
- **Step 05, plan 40.** Three remainder files. Alternative: delete the local `abcmemory-vocabulary`, `operator-only-git-operations`, and `e2e-suite-title` files and keep only the shared text. Kept: `abcdeploysteps` applies only when the repo word is `metaboost`, only alpha (`alpha.metaboost.cc`), and this repo has no mobile app; do not trigger **Publish (main)** or Metaboost signing publish, and publish tags come from `staging`; non-default suite titles still end with `(admin_only_email)` or `(user_signup_email)`.
- **Step 05, plans 41 and 42.** Plan length in four places. Alternative: change only `.cursorrules`. The same 300-line cap also sits in `global`, `plan-files-convention`, and the contributor doc, so all four use Podverse's check: past about 500 lines, see whether the plan is two changes.
- **Step 05, plan 40.** `single-readme` stays. Alternative: delete it because the shared `documentation-conventions` skill already requires one root `README.md`. The MetaBoost rule still checks that, and it still checks that the only `INDEX.md` is `.cursor/skills/INDEX.md`.
- **Step 05, plan 43.** Worktree sentence in one place. Alternative: add Podverse's `## Plan sets in a worktree` section. MetaBoost has no abcplan runner, and that section is not in the MetaBoost skill.
