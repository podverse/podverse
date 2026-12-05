# Org-shared: copy-paste prompts

Run one prompt at a time, in order. Wait for each to finish and verify it before the next. Plan
order and dependencies are in `00-INDEX.md`.

Prompt 01 runs from the Podverse checkout. It moves this set into `org-shared`, so every later
prompt runs from the `org-shared` checkout. The path `.llm/plans/active/org-shared/` is the same
in both.

Several prompts stop partway for an operator step (create a repo, run a history import, swap a
submodule). Do the step, then reply in the same chat so the agent continues.

| Prompt | Plan | Cursor model    | Reasoning  | Why                                      |
| ------ | ---- | --------------- | ---------- | ---------------------------------------- |
| 01     | 01   | Cursor Grok 4.7 | extra high | New repo skeleton, moves this set        |
| 02     | 02   | Cursor Grok 4.7 | extra high | Script plus edits in four repos          |
| 03     | 03   | Cursor Grok 4.7 | extra high | Must confirm extension behavior first    |
| 04     | 04   | Cursor Grok 4.7 | extra high | Package, generator, parity tests         |
| 05     | 05   | Cursor Grok 4.7 | extra high | Web, mobile, i18n, and package removal   |
| 06     | 06   | Cursor Grok 4.7 | extra high | Renames across about 80 components       |
| 07     | 07   | Cursor Grok 4.7 | extra high | History import and submodule swap        |
| 08     | 08   | Cursor Grok 4.7 | extra high | History import and script paths          |
| 09     | 09   | Cursor Grok 4.7 | extra high | Repo rename and env names                |
| 10     | 10   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |
| 11     | 11   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |
| 12     | 12   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |

---

- [ ] **Prompt 01** complete

Before pasting: the `org-naming` rule is committed and pushed in llm-guidance.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/01-create-org-shared.md from the Podverse checkout.

Read 00-INDEX.md in the same directory first. Ask the license question, then build the org-shared skeleton and move this plan set. Do not commit or push.
```

- [ ] **Prompt 02** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/02-org-labels.md from the org-shared checkout.

Labels sync never deletes. Ask before writing renovate-config operator commands if that repo has no develop branch. Do not commit or push.
```

- [ ] **Prompt 03** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/03-org-terminals-workspace.md from the org-shared checkout.

Confirm how the terminals extension loads files from multiple workspace folders before moving tabs, and report it. Do not commit or push.
```

- [ ] **Prompt 04** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/04-org-tokens-package.md from the org-shared checkout.

The six Podverse themes must match today's SCSS exactly. Run the package build and tests and fix until they pass. Do not publish, commit, or push.
```

- [ ] **Prompt 05** complete

Before pasting: `@podverse/org-tokens` is on npm.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/05-podverse-adopt-tokens.md. Edit the Podverse checkout (../podverse from org-shared).

File the GitHub issue first. Do not run tests; end with the operator's verification commands and terminal tab names.
```

- [ ] **Prompt 06** complete

Before pasting: `@podverse/org-tokens` is on npm. May run alongside prompt 05 in a separate chat.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/06-metaboost-adopt-tokens.md. Edit the MetaBoost checkout (../metaboost from org-shared).

Start your final message with the old-to-new property mapping table. Saved dark and light cookies must map to graphite and graphite-light. Do not run tests.
```

- [ ] **Prompt 07** complete

Before pasting: prompts 05 and 06 are merged or have no uncommitted work.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/07-merge-llm-guidance.md from the org-shared checkout.

Stop after Part A and again before Part C's submodule swap, and wait for the operator to reply each time. Do not commit or push.
```

- [ ] **Prompt 08** complete

Before pasting: plan 07 is merged in both monorepos.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/08-merge-agent-tools.md from the org-shared checkout.

Stop after Part A and wait for the operator. Scripts use the sibling ../org-shared checkout, not the submodule. Do not commit or push.
```

- [ ] **Prompt 09** complete

Before pasting: `chore/pv-dev-env-integration` is merged in both monorepos.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared/09-rename-pv-dev-env.md from the org-shared checkout.

Stop after Part A and wait for the operator. Do not commit or push.
```

- [ ] **Prompt 10** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared/10-shared-web-components.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. Do not implement.
```

- [ ] **Prompt 11** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared/11-shared-react-native.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. Do not implement.
```

- [ ] **Prompt 12** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared/12-org-constants.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. Do not implement.
```
