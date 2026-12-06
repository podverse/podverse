# Cron jobs wait for the schema migration

Issue: https://github.com/podverse/podverse/issues/426

## How to use

Paste the prompt into a chat on this branch. One agent. Do not post the issue comment.

**Optional — one chat runs the whole set:** paste
`Orchestrate .llm/plans/active/426-cron-wait-for-schema/ with .cursor/prompts/plan-orchestrator.md.`
(Cursor Grok 4.7 · medium). It stops at the first blocker. Use the prompt below instead when
you want to read the result before anything is archived.

**Optional — run the set unattended (Root tab):**
`node ../org-shared/agent-tools/plan-runner/run-plan-set.mjs 426-cron-wait-for-schema`. It stops at the first blocker; see the
plan-runner README to resume.

## Phase 1

- [x] **01 — Cron jobs wait for the schema**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/426-cron-wait-for-schema/01-cron-wait-for-schema.md

If a product choice is still open, stop and ask.

Draft the ticket reply in .llm/plans/active/426-cron-wait-for-schema/proposed-reply.md and repeat it in a fenced text block in your final message. Do not post it. Do not recommend posting or closing the issue. That recommendation waits until the change is merged into develop.

Do not run tests, lint, kustomize, or the contract script.

Append the release scratchpad entry from the plan. Do not edit other entries.

This is the last prompt. Move the whole set to .llm/plans/completed/426-cron-wait-for-schema/ after the reply file is written.

End your response with a fenced bash block of these operator commands for the Root tab. Do not run them:

bash infra/k8s/scripts/check_cronjob_contract.sh
kustomize build --load-restrictor LoadRestrictionsNone infra/k8s/base/cron
```
