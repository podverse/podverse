# Org-shared now: copy-paste prompts

Run one prompt at a time, in order. Wait for each to finish and verify it before the next. Plan
order and dependencies are in `00-INDEX.md`.

Every prompt in this file is safe while Podverse Renovate pull requests are still open. Do not
paste prompts from `../org-shared-later/`.

Prompt 01 runs from the Podverse checkout. It moves this set and `org-shared-later` into
`org-shared`, so every later prompt runs from the `org-shared` checkout. The path
`.llm/plans/active/org-shared-now/` is the same in both.

Several prompts stop partway for an operator step (create a repo, publish, run a history
import). Do the step, then reply in the same chat so the agent continues.

| Prompt | Plan | Cursor model    | Reasoning  | Why                                      |
| ------ | ---- | --------------- | ---------- | ---------------------------------------- |
| 01     | 01   | Cursor Grok 4.7 | extra high | New repo skeleton, moves both plan sets  |
| 02     | 02   | Cursor Grok 4.7 | extra high | Script plus edits in four repos          |
| 03     | 03   | Cursor Grok 4.7 | extra high | Must confirm extension behavior first    |
| 04     | 04   | Cursor Grok 4.7 | extra high | Package, generator, parity tests         |
| 05     | 05   | Cursor Grok 4.7 | extra high | Renames across about 80 components       |
| 06     | 06   | Cursor Grok 4.7 | extra high | History import into org-shared only      |
| 07     | 07   | Cursor Grok 4.7 | extra high | History import into org-shared only      |

---

- [ ] **Prompt 01** complete

Before pasting: the `org-naming` rule is committed and pushed in llm-guidance.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/01-create-org-shared.md from the Podverse checkout.

Read 00-INDEX.md in the same directory first. Ask the license question, then build the org-shared skeleton and move both plan sets (org-shared-now and org-shared-later). Do not commit or push. Do not run anything in org-shared-later.
```

- [ ] **Prompt 02** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/02-org-labels.md from the org-shared checkout.

Labels sync never deletes. Ask before writing renovate-config operator commands if that repo has no develop branch. Do not commit or push.
```

- [ ] **Prompt 03** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/03-org-terminals-workspace.md from the org-shared checkout.

Confirm how the terminals extension loads files from multiple workspace folders before moving tabs, and report it. Do not commit or push.
```

- [ ] **Prompt 04** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/04-org-tokens-package.md from the org-shared checkout.

The six Podverse themes must match today's SCSS exactly. Run the package build and tests and fix until they pass. Do not publish, commit, or push.
```

- [ ] **Prompt 05** complete

Before pasting: `@podverse/org-tokens` is on npm.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/05-metaboost-adopt-tokens.md. Edit the MetaBoost checkout (../metaboost from org-shared).

Start your final message with the old-to-new property mapping table. Saved dark and light cookies must map to graphite and graphite-light. Do not run tests.
```

- [ ] **Prompt 06** complete

Before pasting: prompts 02, 03, and 05 are committed, including any llm-guidance edits.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/06-import-llm-guidance.md from the org-shared checkout.

Stop after Part A and wait for the operator to reply. Do not swap the submodule in Podverse or MetaBoost. Do not archive llm-guidance. Do not commit or push.
```

- [ ] **Prompt 07** complete

Before pasting: plan 06 is on org-shared `main`.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-now/07-import-agent-tools.md from the org-shared checkout.

Stop after Part A and wait for the operator. Do not change Podverse or MetaBoost script paths. Do not archive agent-tools. Do not commit or push.
```
