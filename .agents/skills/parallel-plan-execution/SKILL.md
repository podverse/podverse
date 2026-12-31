---
name: parallel-plan-execution
description: Use when a Podverse plan runs more than one agent. Each agent that runs at the same time has its own worktree. Same-tree parallel is an error.
---

# Parallel Plan Execution Strategy

Two agents do not share one checkout. A prompt that runs at the same time as another has its own
worktree. Same-tree parallel is an error. The rest of this skill is how to split the work. Every
prompt still names a model and a reasoning level.

This skill guides you through creating execution plans that can be efficiently parallelized across multiple Cursor or OpenCode agents, maximizing throughput while minimizing user effort.

## When to Use This Skill

Use this approach when:

- Working on tasks affecting 10+ files
- Multiple independent changes can be made simultaneously
- User wants to leverage parallel agent execution
- Task can be broken into logical, independent units of work

## Core Principles

> **🚀 AGENT BEHAVIOR**: When a copy-pasta prompt is pasted, execute it immediately. The act of pasting IS the instruction to execute. See "Executing Copy-Pasta Prompts" section below for details.

### 1. Dependency Analysis

Before creating plans, identify:

- **Sequential dependencies**: Task B requires Task A completion (phases must run in order)
- **Parallel opportunities**: Tasks can execute simultaneously (agents within a phase)
- **Shared resources**: Files modified by multiple tasks (requires coordination)
- **Merge independence**: Only work that can merge on its own gets its own worktree

**When a phase gets separate worktrees:** each prompt in a parallel group gets its own
`**Worktree:** <branch>` line and the set runs with `--worktrees`. Give separate worktrees only
when the prompts are truly independent and can be merged separately (each branch can ship or be
reviewed on its own). If prompts touch the same file, depend on each other's change, or must
merge together so the base branch never breaks, keep them in the same worktree and run them
serially. When in doubt, keep one worktree.

**Critical distinction**:

- **Phases**: Run sequentially (Phase 1 completes → Phase 2 starts → Phase 3 starts).
- **Within a phase, order matters.** If the "How to use" says "run A, then B, then C and D
  in parallel", that means: run A → **wait for A to finish** → run B → **wait for B to
  finish** → then run C and D in parallel, each in its own worktree. Only start the parallel group
  after the prior sequential steps in that phase have completed. **Wait for all agents in
  the parallel group to finish** before starting the next phase.
- **Agents marked "in parallel"** in the same step run simultaneously, each in its own worktree; do not start them
  until any "then" steps before them in that phase are done.

### 2. Plan Hierarchy

Create a clear hierarchy:

```
migration-00-EXECUTION-ORDER.md    # Master orchestration guide
migration-00-SUMMARY.md            # Complete scope and file inventory
migration-01-feature-area-1.md    # Focused execution plan
migration-02-feature-area-2.md    # Focused execution plan
...
migration-COPY-PASTA.md           # Ready-to-paste agent prompts
```

### 3. DRY Principle for Plans

**Detailed plans**: Keep full instructions, file lists, code examples in numbered plan files
**Copy-pasta file**: Should REFERENCE plan files, not duplicate their content

Example copy-pasta prompt:

```
Read and execute .llm/plans/active/feature/migration-08-podcast-pages.md

Follow all instructions to update 5 podcast-related files.

Core rule: [One-line reminder of key principle]
```

## Step-by-Step Workflow

### Step 1: Analyze Scope

1. **Count affected files** - Get precise numbers
2. **Identify file groups** - Group by feature area, directory, or logical domain
3. **Map dependencies** - Which groups depend on others?
4. **Estimate complexity** - Files per group, change types

### Step 2: Create Master Summary

File: `migration-00-SUMMARY.md`

Include:

- Total file count
- Breakdown by category
- Files that need changes vs already correct
- High-level strategy overview

### Step 3: Create Execution Order

File: `migration-00-EXECUTION-ORDER.md`

Define phases:

```markdown
## Phase 1: Critical Path (Sequential)

- Files that MUST be done first
- Blockers for other work

## Phase 2: Feature Groups (Parallel)

- Group A: Files 1-5 (can run in parallel with B, C, D)
- Group B: Files 6-10 (can run in parallel with A, C, D)
- Group C: Files 11-15 (can run in parallel with A, B, D)
- Group D: Files 16-20 (can run in parallel with A, B, C)

## Phase 3: Cleanup/Utils (Parallel)

- Utility files
- Documentation updates
```

### Step 4: Create Focused Execution Plans

One file per parallelizable group:

`migration-08-podcast-pages.md`:

````markdown
# Migration Part 8: Podcast Pages

## Scope

Update QueryParams imports in podcast-related pages.

## Files to Update (5)

### 1. apps/web/src/app/podcast/[channel_id]/PodcastDropdownConfig.ts

**Current**:

```typescript
[exact current code]
```
````

**Fixed**:

```typescript
[exact new code]
```

### 2. apps/web/src/app/podcast/[channel_id]/PodcastClient.tsx

[... detailed instructions ...]

## Tests

- Add or update: [spec, flow, or unit test paths this plan owns]

````

No operator command block in numbered plans. The cumulative verification list lives once, in the
last prompt or Close of `COPY-PASTA.md` (**response-ending-make-verify** § Plan sets).

When a plan edits a file listed in **large-file-reading** (`openapi.yml`, the baseline schema
SQL, `PlaybackProvider.tsx`, the i18n catalogs, and so on), name the anchor (route path,
`operationId`, table, symbol, or key prefix) so the executor can Grep straight to it.

### Step 5: Create Copy-Pasta File

File: `migration-COPY-PASTA.md` (or `COPY-PASTA.md` in a plan set)

**CRITICAL**: Make execution rules clear at the top:
- Phases are SEQUENTIAL (must wait for each to complete)
- Agents WITHIN phases run in PARALLEL
- Plan prose follows **llm-safe-plan-vocabulary**. Call a code change under measurement a change,
  an option, or a trial. Do not use a person-role noun for it, and do not mark a prompt dead.

**Required: model and reasoning on every prompt.** Put **`Model:`** and **`Reasoning:`**
**outside** the fenced paste block — in the heading / checklist prose the operator reads before
copying. The model and thinking depth are selected in the active harness's UI or runner, not by
text the agent reads; lines inside the paste fence do nothing useful. Reasoning is thinking depth
for that model (not the model name).

**Eligible models and how to choose:** the harness tables in
[reference-model-policy.md](/.agents/skills/plan-runner/reference-model-policy.md) are the only source. Cursor defaults to
Cursor Grok 4.7; Gemini 4 Neon is allowed only after the operator approves it before planning.
OpenCode uses only DeepSeek V4.1 Flash 1214, without Fast. Do not recommend Auto or any other
model. The active harness's policy defines the reasoning levels and which one each prompt gets.

Put a **phase-level summary table** (prompt, model, reasoning, why) at the top of COPY-PASTA so the
operator sees the whole mix at once, plus the per-prompt line above each fence.

**Operator steps stay outside the paste.** The fence is only work the agent can finish in that
turn. A person switching Metro, installing a device, or tapping a screen is checklist prose above
the fence. A wait inside the fence is a sentence: stop this turn, and do not run the next command
until the operator replies that the step is done. A shell comment between two commands is not a
wait. Authoring detail: [reference-model-policy.md](/.agents/skills/plan-runner/reference-model-policy.md).

**Close folds into the last prompt** when the last phase is a single prompt; keep a separate
Close only when the last phase runs prompts at the same time. A set of only Cursor Grok 4.7
prompts with no hand steps also gets the optional orchestrate line. Both:
[reference-model-policy.md](/.agents/skills/plan-runner/reference-model-policy.md).

Example per prompt (model/reasoning **outside** the fence):

```markdown
- [ ] **Prompt 3** complete

**Model:** Cursor Grok 4.7 · **Reasoning:** high

\`\`\`
Read and execute .llm/plans/active/feature/migration-03.md

[2-3 line summary]

Do not run tests during agent work.
\`\`\`
```

A worktree line sits with the model line, outside the fence:

```markdown
- [ ] **Prompt 2A** complete

**Model:** Cursor Grok 4.7 · **Reasoning:** medium
**Worktree:** feature/migration-group-a

\`\`\`
Read and execute .llm/plans/active/feature/migration-08-group-a.md
\`\`\`
```

Structure:
```markdown
# [Feature] - Copy-Pasta Prompts for Parallel Execution

## ⚠️ CRITICAL: Execution Rules

**SEQUENTIAL PHASES** - Each phase must COMPLETE before the next:
- Phase 1 → WAIT → Phase 2 → WAIT → Phase 3 → WAIT → Verify

**DO NOT** run phases simultaneously
**DO** run agents within each phase simultaneously

## How to Use
1. Select the recommended **Model** and **Reasoning** in the harness UI or run through plan-runner
2. Phase 1: Copy the fenced prompt → paste → execute (1 agent) → **WAIT FOR COMPLETION**
3. Phase 2: Copy 4 fenced prompts → paste into 4 agents → execute all → **WAIT FOR ALL TO COMPLETE**
4. Phase 3: Copy 2 fenced prompts → paste into 2 agents → execute both → **WAIT FOR BOTH TO COMPLETE**

---

## PHASE 1: CRITICAL (Sequential)

### Agent 1: Critical Fix

**Model:** Cursor Grok 4.7 · **Reasoning:** high

\`\`\`
Read and execute .llm/plans/active/feature/migration-06-critical.md

[2-3 line summary of what this fixes]
\`\`\`

---

## PHASE 2: PARALLEL EXECUTION (4 Agents)

### Agent 2A: Group A

**Model:** Cursor Grok 4.7 · **Reasoning:** medium
**Worktree:** feature/migration-group-a

\`\`\`
Read and execute .llm/plans/active/feature/migration-08-group-a.md

[1 line core rule reminder]
\`\`\`

### Agent 2B: Group B

**Model:** Cursor Grok 4.7 · **Reasoning:** high
**Worktree:** feature/migration-group-b

\`\`\`
Read and execute .llm/plans/active/feature/migration-09-group-b.md

[1 line core rule reminder]
\`\`\`
[... etc for all parallel groups ...]
```
## Naming Conventions

### Plan Files

- `00-` prefix: Meta files (summary, execution order)
- `01-99`: Execution plans (numbered by phase/group)
- Descriptive names: `migration-08-podcast-pages.md` not `migration-8.md`

### Copy-Pasta Prompts

- Clear phase markers: "PHASE 1", "PHASE 2", etc.
- Agent labels: "Agent 2A", "Agent 2B" for easy reference
- Parallel indicators: "(Execute in Parallel - 4 Agents)"
- **Model** and **Reasoning** on every prompt, **outside** the paste fence
  (eligible models and levels per [reference-model-policy.md](/.agents/skills/plan-runner/reference-model-policy.md)).
- **Worktree:** on each prompt that runs alongside another in its own branch; unstated means the
  launch checkout and serial execution.

## Efficiency Metrics

Track and communicate:

- **Total files**: Overall scope
- **Parallel groups**: How many can run simultaneously
- **Time savings**: Sequential time vs parallel time
- **Max parallelization**: "4 agents simultaneously in Phase 2!"

Example:

```
Sequential: 45-60 minutes
Parallel (4 agents): 12-18 minutes
Savings: ~70% time reduction
```

## Common Patterns

### Pattern 1: Import Migration

**Scenario**: Moving imports from package A to package B across many files

**Strategy**:

- Group by feature area (podcast pages, music pages, utils)
- Each group processes independently
- Shared rule: Types X,Y stay in A; types Z move to B

### Pattern 2: Codebase-Wide Refactor

**Scenario**: Renaming/moving functions across 100+ files

**Strategy**:

- Phase 1: Update function definition
- Phase 2: Update imports in parallel by directory
- Phase 3: Update function calls in parallel by directory

### Pattern 3: Feature Implementation

**Scenario**: Adding new feature across multiple layers

**Strategy**:

- Phase 1: Backend API (sequential - foundation)
- Phase 2: Multiple frontend components (parallel)
- Phase 3: Tests and documentation (parallel)

## Shared files two agents will both reach for

"Independent work" is decided by **files touched**, not by feature area. Some files in this repo are
touched by nearly every prompt in a set regardless of how cleanly the features divide, so two agents
running at once will both edit them:

| File                                        | Why every prompt reaches it                       |
| ------------------------------------------- | ------------------------------------------------- |
| `packages/i18n-catalog/*/originals/*.json`  | Any user-facing string on any surface             |
| `apps/mobile/e2e/<area>.yaml`               | Each prompt extends coverage for the same screen  |
| `apps/api/openapi.yml`                      | Any API surface change                            |
| The set's own `COPY-PASTA.md`               | Each agent checks its own prompt off              |
| The screen or navigator a feature lives on  | Later prompts mount into what earlier ones built  |
| `release-notes/scratchpad/<branch>.md`      | Every prompt that changes a shipped surface       |
| `apps/mobile/vitest.config.ts`              | Mobile prompts that add a test directory or alias |
| `apps/mobile/src/navigation/index.tsx`      | Any prompt that adds a mobile screen or route     |

Two mitigations, in order of preference:

1. **Serialize the prompts that share a file.** An execution order that says "03 and 04 may run in
   parallel *if two agents split files*" is telling you to check first — when they don't split, run
   them in sequence. Correctness is worth more than the wall-clock saving.
2. **When you do parallelize, constrain the edits.** Tell each agent to make **targeted insertions**
   into shared files and **never rewrite a whole file**, and name which keys or sections it owns.
   A whole-file write loses the sibling agent's work; two `StrReplace` edits at different offsets
   generally survive each other.

Give every parallel agent an explicit **ownership boundary** in its prompt: the files it owns, the
files it must not touch, and the contract (component name, props, file path) another agent left for
it to build on. Agents cannot see each other's prompts, so an unstated boundary is an unenforced one.

Every prompt that runs alongside another follows these rules:

- Edit only the files you own.
- Run type-check, unit tests, and formatters on your own files or workspace, never on broad globs.
- Report errors in files you don't own in your final message; don't fix them.
- Put your release-notes entry in your final message under "Release notes entry" instead of
  writing `release-notes/scratchpad/<branch>.md` (**release-notes-scratchpad**).

## Anti-Patterns to Avoid

❌ **Don't**: Skip model or reasoning recommendation on COPY-PASTA prompts
❌ **Don't**: Put **Model:** / **Reasoning:** inside the fenced paste block (UI selection, not agent text)
✅ **Do**: Label each prompt **above** the fence with **Model:** and **Reasoning:** (levels per the active harness's policy)

❌ **Don't**: Hide an operator gesture in a shell comment between two commands the agent will run together
✅ **Do**: Keep that gesture above the fence, and write an explicit stop-this-turn inside the fence ([reference-model-policy.md](/.agents/skills/plan-runner/reference-model-policy.md))

❌ **Don't**: Copy all details into copy-pasta prompts
✅ **Do**: Reference detailed plan files from copy-pasta prompts

❌ **Don't**: Create artificial parallelization (files that could conflict)
✅ **Do**: Only parallelize truly independent work

❌ **Don't**: Let a parallel agent rewrite a shared catalog / spec file wholesale
✅ **Do**: Scope it to targeted insertions and name the keys or sections it owns

❌ **Don't**: Make phases too granular (1 file per plan)
✅ **Do**: Group related files (3-7 files per plan is ideal)

❌ **Don't**: Put operator verification commands in each plan or intermediate prompt; the operator
tests once, after the set
✅ **Do**: Write the cumulative verification list once, in the last prompt or Close

## Template: Quick Start

Use this template for new parallel planning tasks:

```markdown
# [Task Name] - Execution Plans

Created: [Date]
Total Files: [N]
Parallel Groups: [M]

## Phase 1: [Critical/Foundation]

- [Essential task that blocks others]

## Phase 2: [Main Work] (Parallel)

- Group A: [3-7 files]
- Group B: [3-7 files]
- Group C: [3-7 files]

## Phase 3: [Cleanup] (Parallel)

- Group X: [Final touches]
- Group Y: [Documentation]

---

migration-00-SUMMARY.md: Complete inventory
migration-00-EXECUTION-ORDER.md: Master guide
migration-01-_.md through migration-NN-_.md: Execution plans
migration-COPY-PASTA.md: Ready-to-paste prompts
```

## Verification Checklist

Before finalizing plans:

- [ ] All files accounted for in summary
- [ ] Dependencies clearly identified
- [ ] Parallel groups don't have conflicts
- [ ] Each plan names the tests it adds or updates; the last prompt or Close has the cumulative
      verification list
- [ ] Copy-pasta references plans (doesn't duplicate)
- [ ] Every COPY-PASTA prompt has **Model:** and **Reasoning:** outside the paste fence
- [ ] Prompts that run in parallel have **Worktree:** branches, and only truly independent work
      that can merge separately gets its own worktree
- [ ] Operator actions are above the fence; a wait inside it is an explicit stop-this-turn
- [ ] Execution order is clear
- [ ] Time estimates provided

## Example Output Structure

```
.llm/plans/active/feature-name/
├── migration-00-EXECUTION-ORDER.md     # Master guide
├── migration-00-SUMMARY.md             # Complete scope
├── migration-01-verify-correct.md      # Files already correct
├── migration-06-critical-fix.md        # Phase 1
├── migration-08-group-a.md            # Phase 2 (parallel)
├── migration-09-group-b.md            # Phase 2 (parallel)
├── migration-10-group-c.md            # Phase 2 (parallel)
├── migration-11-group-d.md            # Phase 2 (parallel)
├── migration-12-cleanup.md            # Phase 3 (parallel)
├── migration-13-utils.md              # Phase 3 (parallel)
└── migration-COPY-PASTA.md            # Prompts referencing above
```

## Success Indicators

You've done this well when:

- **Execution rules are at the top** - User immediately understands phase sequencing
- **Phase dependencies are crystal clear** - "WAIT FOR COMPLETION" explicit between phases
- User can copy-paste 4-6 prompts and execute in parallel **within each phase**
- Each prompt is 3-5 lines (references detailed plan)
- Detailed plans are comprehensive (50-100+ lines each)
- No redundant information across files
- Clear phase dependencies (sequential) vs agent parallelization (within phase)
- Measurable time savings from parallelization
- One cumulative verification list, in the last prompt or Close

**User should never wonder**: "Can I start Phase 2 while Phase 1 is running?" Answer must be obvious: NO.

## Executing Copy-Pasta Prompts

**CRITICAL BEHAVIOR**: When a copy-pasta prompt from `migration-COPY-PASTA.md` is pasted into an agent:

### Immediate Execution Rule

- **Execute immediately** - Do NOT ask for confirmation or additional instructions
- **Prompt is self-contained** - All necessary context is included in the prompt
- **No explanation needed** - User pasting = user requesting execution
- **A stop in the paste is binding.** If the prompt says to stop the turn and wait until the
  operator replies that a step is done, stop. Do not run the command that follows that wait in
  the same turn. "Execute immediately" means do not ask whether to start. It does not mean run a
  command the prompt told you to hold. The operator's later reply is the instruction to continue.

### Recognition Pattern

If the pasted message:

1. References a plan file (e.g., "Read and execute .llm/plans/active/...")
2. Comes from the copy-pasta file structure
3. Contains no additional user instructions beyond the prompt itself

**Then**: Execute the prompt immediately without requesting clarification.

### Example Scenarios

**User pastes**:

```
Read and execute .llm/plans/active/helpers-split/migration-08-podcast-pages.md

Follow all instructions to update 5 podcast-related files.

Core rule: Move QueryParams to @podverse/helpers-browser
```

**Agent should**: Immediately read the plan file and begin execution.

**Agent should NOT**: Ask "Would you like me to execute this?" or wait for additional confirmation.

### Why This Matters

- Copy-pasta prompts are designed for efficient parallel execution
- User has already made the decision to execute by pasting the prompt
- Asking for confirmation adds unnecessary friction and delay
- The prompt structure itself IS the user's instruction

### Final COPY-PASTA step

When the pasted prompt is the **last** step in the plan set (`COPY-PASTA.md` / `00-EXECUTION-ORDER.md`):

- Assume the operator ran all prior COPY-PASTA prompts without running tests.
- After implementation and plan archiving, end the response with **all** cumulative verification commands for the entire set in one fenced `bash` block (see **response-ending-make-verify** skill).

## Related Skills

- `create-plan`: For creating individual plan files
- `Task` tool with `subagent_type: "explore"`: For initial scope analysis
````
