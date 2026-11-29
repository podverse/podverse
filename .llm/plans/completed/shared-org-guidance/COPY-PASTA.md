# Shared LLM guidance — copy-pasta prompts

Operator lock: every prompt is Cursor Grok 4.7, reasoning high. Fast stays off.

## Model mix

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Cursor Grok 4.7 | high | Operator lock for this set |
| 11 | Cursor Grok 4.7 | high | Operator lock for this set |
| 12 | Cursor Grok 4.7 | high | Operator lock for this set |
| 20 | Cursor Grok 4.7 | high | Operator lock for this set |
| 21 | Cursor Grok 4.7 | high | Operator lock for this set |
| 22 | Cursor Grok 4.7 | high | Operator lock for this set |
| 23 | Cursor Grok 4.7 | high | Operator lock for this set |
| 40 | Cursor Grok 4.7 | high | Operator lock for this set |
| 41 | Cursor Grok 4.7 | high | Operator lock for this set |
| 42 | Cursor Grok 4.7 | high | Operator lock for this set |
| 43 | Cursor Grok 4.7 | high | Operator lock for this set |

## Critical: execution rules

Phases are sequential. Finish every prompt in a phase before the next phase starts.

Prompts that share a phase edit disjoint files. Run them at the same time.

Do not run phases at the same time.

The operator authorized the git writes in prompts 10, 22, 40, and 43. Every other prompt leaves the tree uncommitted.

Those writes are only:

1. Prompt 10 creates public `github.com/podverse/llm-guidance` and pushes `develop`.
2. Prompt 22 commits the store, pushes that `develop`, then commits and pushes Podverse `feature/shared-org-guidance`.
3. Prompt 40 pushes `llm-guidance` `develop` only when the MetaBoost checkout cannot see the store files, then fast-forwards that submodule.
4. Prompt 43 commits and pushes MetaBoost `llm/guidance`.

No force push. No pull request. No merge. No push of `develop`, `staging`, or `main` on Podverse or MetaBoost.

## How to use

Select **Cursor Grok 4.7** and reasoning **high** in the Cursor UI. Fast stays off.

1. Phase 1: one agent. It creates the public repo and pushes `develop`.
2. Phase 2: two agents. Wait for both.
3. Phase 3: four agents. Wait for all four.
4. Phase 4: one agent. Wait.
5. Phase 5: one agent. It commits and pushes the store and the Podverse feature branch.
6. Phase 6: one agent. It publishes the store only when the MetaBoost submodule cannot see the files.
7. Phase 7: one agent. It commits and pushes the MetaBoost branch, archives the set, and prints the verification command.

**Optional — run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run shared-org-guidance`. The script passes `--parallel`. Phases with several prompts are parallel-safe. It stops at the first blocker; resume that same agent.

---

## Phase 1 — Store repo

One agent. Files: `/Users/mitcheldowney/repos/pv/llm-guidance` (`README.md`, `MARKER`, `link-into-consumer.sh`, `test/link-into-consumer.sh`, `rules/.gitkeep`, `skills/.gitkeep`, `prompts/.gitkeep`, `hooks/.gitkeep`).

- [x] **10 — LLM guidance store**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/10-llm-guidance-store.md

Create the llm-guidance repo and the link script. Do not edit Podverse or MetaBoost. Do not move existing guidance bodies.

The operator authorized these commands and no others. This is the explicit request. Do not stop for a person to run them. Do not force-push. Do not open a pull request. From /Users/mitcheldowney/repos/pv/llm-guidance, after git init -b develop, when the remote develop ref is not already present:

git add MARKER README.md link-into-consumer.sh test/link-into-consumer.sh rules/.gitkeep skills/.gitkeep prompts/.gitkeep hooks/.gitkeep
git commit -m 'Add the shared Cursor guidance store.'
gh repo create podverse/llm-guidance --public --source=. --remote=origin --push
gh repo edit podverse/llm-guidance --default-branch develop

When git ls-remote git@github.com:podverse/llm-guidance.git develop succeeds, finish with RUNNER-STATUS: DONE. When it fails, stop with RUNNER-STATUS: BLOCKED and the error. Do not add a submodule.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md. Do not run tests. Do not edit release-notes/scratchpad.md. The release scratchpad is none.
```

---

## Phase 2 — Wire both consumers

Two agents. Wait for phase 1, including the public repo.

- **11** owns Podverse `.gitmodules`, the `llm-guidance` gitlink, `.cursor/rules/llm-guidance-load.mdc`, `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, `.cursor/skills/llm-cursor-source/SKILL.md`.
- **12** owns MetaBoost `.gitmodules`, the `llm-guidance` gitlink, `.cursor/rules/llm-guidance-load.mdc`, on branch `llm/guidance`.

- [x] **11 — Podverse loads LLM guidance**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/11-podverse-load.md

Point this Podverse checkout at the llm-guidance submodule and add the load contract. Do not move existing guidance bodies.

Edit only these Podverse paths: .gitmodules, the llm-guidance gitlink, .cursor/rules/llm-guidance-load.mdc, docs/development/llm/DOCS-DEVELOPMENT-LLM.md, .cursor/skills/llm-cursor-source/SKILL.md. Do not edit MetaBoost. Do not edit store bodies.

This phase runs beside prompt 12. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not run tests. Do not end with operator verification commands.
```

- [x] **12 — MetaBoost loads LLM guidance**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/12-metaboost-load.md

Point the MetaBoost checkout at the llm-guidance submodule and add the load contract. Create or check out branch llm/guidance. Do not edit the Podverse tree. Do not move existing guidance bodies.

Edit only these MetaBoost paths: .gitmodules, the llm-guidance gitlink, .cursor/rules/llm-guidance-load.mdc. Do not edit .cursorrules, the contributor doc, or the llm-cursor-source skill.

This phase runs beside prompt 11. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not run tests. Do not end with operator verification commands.
```

---

## Phase 3 — First shared bodies and local docs

Four agents. Wait for phase 2.

- **20** owns the clean-copy rule names under Podverse `llm-guidance/rules/` and the matching Podverse `.cursor/rules/` files.
- **23** owns Podverse `.cursor/skills/git-worktree-sibling/SKILL.md` only.
- **41** owns MetaBoost `.cursor/skills/llm-cursor-source/SKILL.md` and `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`.
- **42** owns MetaBoost `.cursorrules`, `.cursor/skills/global/SKILL.md`, and `.cursor/skills/plan-files-convention/SKILL.md`.

- [x] **20 — Shared rules that copy cleanly**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/20-shared-rules.md

Copy the listed Podverse rules into the llm-guidance store, apply the listed edits, delete the Podverse copies, and run the link script. Podverse text wins.

Edit only the rule paths in that plan's Files list, inside this Podverse checkout's llm-guidance submodule and .cursor/rules. Do not edit llm-guidance-load.mdc, MARKER, the link script, the contributor doc, the llm-cursor-source skill, or git-worktree-sibling. Do not edit MetaBoost.

This phase runs beside prompts 23, 41, and 42. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not commit, push, or run gh. Do not run tests. Do not end with operator verification commands.
```

- [x] **23 — Podverse guidance that stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/23-podverse-guidance-remainder.md

Add the submodule init paragraph to the Podverse worktree skill. Leave every other Podverse-only file where it is.

Edit only .cursor/skills/git-worktree-sibling/SKILL.md in this Podverse checkout. Do not edit the store. Do not edit MetaBoost.

This phase runs beside prompts 20, 41, and 42. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not commit, push, or run gh. Do not run tests. Do not end with operator verification commands.
```

- [x] **41 — MetaBoost source of truth**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/41-metaboost-source-of-truth.md

Update the MetaBoost llm-cursor-source skill and the MetaBoost contributor doc to the shared load policy. Drop the 300-line plan cap from that doc. Do not rewrite the store rule.

Edit only these MetaBoost paths, on llm/guidance: .cursor/skills/llm-cursor-source/SKILL.md and docs/development/llm/DOCS-DEVELOPMENT-LLM.md. Do not edit .cursor/rules/llm-cursor-source.mdc, .cursorrules, or the Podverse tree.

This phase runs beside prompts 20, 23, and 42. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not commit, push, or run gh. Do not run tests. Do not end with operator verification commands.
```

- [x] **42 — MetaBoost plan length**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/42-metaboost-cursorrules-plan-length.md

Stop asking for a GitHub issue in MetaBoost .cursorrules, and replace the 300-line plan cap in .cursorrules, the global skill, and the plan-files-convention skill. Do not edit the contributor doc.

Edit only these MetaBoost paths, on llm/guidance: .cursorrules, .cursor/skills/global/SKILL.md, .cursor/skills/plan-files-convention/SKILL.md. Do not edit the Podverse tree.

This phase runs beside prompts 20, 23, and 41. Do not edit files you do not own. Report those errors in the final message.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. If you would have appended an entry, put it under Release notes entry in the final message. Do not commit, push, or run gh. Do not run tests. Do not end with operator verification commands.
```

---

## Phase 4 — Shared rule boundaries

One agent. Wait for phase 3. Plan 20's rule moves are already in the tree.

- [x] **21 — Shared rule boundaries**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/21-shared-rule-boundaries.md

Split the three named Podverse rules into a shared body and a Podverse remainder, put the source-of-truth rule in the store, and run the link script. Do not edit the rules plan 20 moved.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. Do not commit, push, or run gh. Do not run tests. Do not end with operator verification commands.
```

---

## Phase 5 — Shared skills

One agent. Wait for phase 4. Prompt 23's worktree edit is already in the tree.

- [x] **22 — Shared skills that copy cleanly**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/22-shared-skills.md

Copy the listed Podverse skills into the store, apply the listed edits, delete the Podverse copies, and run the link script. Do not move git-worktree-sibling. Do not edit store files that plans 20 and 21 wrote.

The operator authorized these commands and no others. This is the explicit request. Do not stop for a person to run them. Do not force-push. Do not open a pull request. From the Podverse repo root, after the files are written:

git -C llm-guidance add rules skills
git -C llm-guidance commit -m 'Share the rules and skills both repos follow.'
git -C llm-guidance push origin develop

Push the Podverse commit only when git rev-parse --abbrev-ref HEAD is feature/shared-org-guidance. Otherwise stop. Do not push Podverse develop, staging, or main.

git add .gitmodules llm-guidance .cursor/rules .cursor/skills docs/development/llm/DOCS-DEVELOPMENT-LLM.md
git commit -m 'Load shared LLM guidance and drop the Podverse copies that moved.'
git push -u origin HEAD

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. Do not run tests. Do not end with operator verification commands.
```

---

## Phase 6 — MetaBoost drops shared copies

One agent. Wait for phase 5, including the store commit.

- [x] **40 — MetaBoost drops shared copies**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/40-metaboost-drop-shared-copies.md

On MetaBoost branch llm/guidance, write the three remainder files, keep the single-readme checks, delete the local copies of names that are in the store, and run the link script. Do not rewrite a store file. Do not edit the Podverse tree.

Read the five store paths in the plan before any delete. When any path is missing, the operator authorized these commands and no others. This is the explicit request. Do not stop for a person to run them. Do not force-push. Do not delete a local file before the five paths are readable. Do not commit MetaBoost.

From the Podverse repo root: git -C llm-guidance push origin develop

From the MetaBoost repo root, on llm/guidance:

git -C llm-guidance fetch origin develop
git -C llm-guidance checkout develop
git -C llm-guidance pull --ff-only origin develop

When the five paths are still missing, stop with RUNNER-STATUS: BLOCKED and the error. When they are readable, continue the plan and finish with RUNNER-STATUS: DONE.

Do not edit .cursorrules, the contributor doc, the llm-cursor-source skill, or git-worktree-sibling.

Do not tick this prompt's checkbox. Do not edit COPY-PASTA.md or release-notes/scratchpad.md. The release scratchpad is none. Do not run tests. Do not end with operator verification commands.
```

---

## Phase 7 — MetaBoost guidance that stays

One agent. Wait for phase 6. This prompt runs alone. It closes the set.

Verification is the last fenced block in the prompt. **Root** tab. No Podverse unit, API, Playwright, or Maestro command. Every plan's release scratchpad is none.

- [x] **43 — MetaBoost guidance that stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/shared-org-guidance/43-metaboost-local-guidance.md

Add the submodule init paragraph to the MetaBoost worktree skill. Leave every other MetaBoost-only guidance file where it is. Do not add a MetaBoost practice to the store. Do not edit the Podverse tree while editing the skill.

The operator authorized these commands and no others. This is the explicit request. Do not stop for a person to run them. Do not force-push. Do not open a pull request. From the MetaBoost repo root, push only when git rev-parse --abbrev-ref HEAD is llm/guidance. Otherwise stop. Do not push MetaBoost develop or main.

git add .gitmodules llm-guidance .cursor .cursorrules docs/development/llm/DOCS-DEVELOPMENT-LLM.md
git commit -m 'Load shared LLM guidance and keep Metaboost-only guidance local.'
git push -u origin HEAD

This is the last prompt. Assume earlier prompts were not tested. Every release scratchpad in this set is none. Do not edit release-notes/scratchpad.md.

Move .llm/plans/active/shared-org-guidance to .llm/plans/completed/shared-org-guidance. Leave .llm/plans/active/metaboost-practice-sweep and .llm/plans/active/metaboost-ci-publish-align where they are. Do not commit that move.

Do not tick this prompt's checkbox.

End the response with one fenced bash block for the Root tab. Do not run it:

cd /Users/mitcheldowney/repos/pv/llm-guidance
bash test/link-into-consumer.sh
```
