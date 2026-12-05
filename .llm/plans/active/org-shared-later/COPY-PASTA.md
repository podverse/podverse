# Org-shared later: copy-paste prompts

Do not paste any prompt from this file yet.

Start only when `podverse/.llm/plans/active/renovate-pr-order.md` is gone, or its Order section
has no items. Until then, run `org-shared-now` only.

These prompts run from the org-shared checkout. `org-shared-now` plan 01 moves this directory
there. The path `.llm/plans/active/org-shared-later/` stays the same. Podverse and MetaBoost
edits use a new worktree from `origin/develop`, one branch and one pull request per repo. The
procedure is **Clean branches** in `00-INDEX.md`. Do not edit a primary checkout.

| Prompt | Plan | Cursor model    | Reasoning  | Why                                      |
| ------ | ---- | --------------- | ---------- | ---------------------------------------- |
| 01     | 01   | Cursor Grok 4.7 | extra high | Submodule swap in both monorepos         |
| 02     | 02   | Cursor Grok 4.7 | extra high | Plan-runner paths in both monorepos      |
| 03     | 03   | Cursor Grok 4.7 | extra high | Web, mobile, i18n, and package removal   |
| 04     | 04   | Cursor Grok 4.7 | extra high | Repo rename and env names                |
| 05     | 05   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |
| 06     | 06   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |
| 07     | 07   | Cursor Grok 4.7 | extra high | Future: writes a detailed plan only      |

---

- [ ] **Prompt 01** complete

Before pasting: the Renovate queue gate is open, and `org-shared-now` plan 06 is on `main`.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-later/01-swap-llm-guidance-submodule.md from the org-shared checkout.

Follow Clean branches. Create worktrees podverse_llm_org_shared_submodule and metaboost_llm_org_shared_submodule from origin/develop before stopping. The history import is already done. Stop before the submodule swap and wait for the operator to reply. The swap runs in those worktrees, not in the primary checkouts. Each repo gets a pull request into develop. Do not commit or push.
```

- [ ] **Prompt 02** complete

Before pasting: plan 01 is merged in both monorepos, and `org-shared-now` plan 07 is on `main`.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-later/02-point-consumers-at-agent-tools.md from the org-shared checkout.

Follow Clean branches. Edit Podverse and MetaBoost only in new worktrees from origin/develop (chore/org-shared-agent-tools in each), each with its own pull request into develop. Do not edit the primary checkouts. Scripts use the sibling ../org-shared checkout, not the submodule. Do not commit or push.
```

- [ ] **Prompt 03** complete

Before pasting: `@podverse/org-tokens` is on npm, and plan 01 is merged in Podverse.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-later/03-podverse-adopt-tokens.md.

Follow Clean branches. Edit Podverse only in a new worktree, feature/org-tokens from origin/develop (../podverse_feature_org_tokens from org-shared). Do not edit the primary Podverse checkout. Open a pull request into develop. File the GitHub issue first. Do not run tests; end with the operator's verification commands and terminal tab names.
```

- [ ] **Prompt 04** complete

Before pasting: `chore/pv-dev-env-integration` is merged in both monorepos, and plan 03 has no uncommitted work.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read and execute .llm/plans/active/org-shared-later/04-rename-pv-dev-env.md from the org-shared checkout.

Follow Clean branches. Podverse and MetaBoost edits go in new worktrees from origin/develop (chore/org-dev-env in each), each with its own pull request into develop. Do not edit the primary checkouts. Stop after Part A and wait for the operator. Do not commit or push.
```

- [ ] **Prompt 05** complete

Before pasting: plan 03 and `org-shared-now` plan 05 are merged.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared-later/05-shared-web-components.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. The detailed plan follows Clean branches: one worktree from origin/develop and one pull request into develop per repo. Do not implement.
```

- [ ] **Prompt 06** complete

Before pasting: plan 03 is merged.

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared-later/06-shared-react-native.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. The detailed plan follows Clean branches: one worktree from origin/develop and one pull request into develop per repo. Do not implement.
```

- [ ] **Prompt 07** complete

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```text
Read .llm/plans/active/org-shared-later/07-org-constants.md from the org-shared checkout.

This is a future plan. Write the detailed plan it describes in its place and stop. The detailed plan follows Clean branches: one worktree from origin/develop and one pull request into develop per repo. Do not implement.
```
