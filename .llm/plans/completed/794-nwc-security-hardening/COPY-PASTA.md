# 794 NWC security hardening — copy-pasta prompts

Issue: #794. No prompt commits, pushes, runs `gh`, or opens an issue.

## How to use

Prompts run one at a time, in this checkout, on `feature/boost-payment-methods`. Do not pass
`--worktrees` or `--parallel`. They share files.

**Run the set unattended (Podverse Root tab):**
`./scripts/abcplan/run.sh run 794-nwc-security-hardening`

Fast stays off. Every prompt is Cursor Grok 4.7.

**Optional — one chat runs the whole set:** paste
`Orchestrate .llm/plans/active/794-nwc-security-hardening/ with .cursor/prompts/plan-orchestrator.md.`
(Cursor Grok 4.7 · medium). It stops at the first blocker.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Cursor Grok 4.7 | extra high | Secret writes and a queue later prompts rely on |
| 11 | Cursor Grok 4.7 | extra high | Approval accepts a wallet |
| 12 | Cursor Grok 4.7 | extra high | Payment proof |
| 13 | Cursor Grok 4.7 | extra high | Log redaction of secrets |
| 20 | Cursor Grok 4.7 | extra high | Sign-out and sign-in clear the wallet |
| 21 | Cursor Grok 4.7 | extra high | Sign-in gate |
| 22 | Cursor Grok 4.7 | extra high | Stored secret bound to an account |
| 23 | Cursor Grok 4.7 | extra high | Android backup of the secret store |
| 24 | Cursor Grok 4.7 | extra high | Fresh install wipes stored secrets |
| 25 | Cursor Grok 4.7 | high | Paste field |
| 30 | Cursor Grok 4.7 | medium | Remove website config |
| 31 | Cursor Grok 4.7 | high | Lint rule for the website boundary |
| 32 | Cursor Grok 4.7 | extra high | Website policy that must not break WebLN or playback |
| 40 | Cursor Grok 4.7 | high | Lightning-only wallet budget request |
| 41 | Cursor Grok 4.7 | high | Per-rail confirmation |
| 50 | Cursor Grok 4.7 | medium | Docs and a rule |
| 99 | Cursor Grok 4.7 | high | Gate, scratchpad, archive |

## Phase 1 — Controller and payments

10, 11, 12, and 13 run under this heading, one at a time. 11, 12, and 13 edit `nwcApproval.ts`
after 10. 12 also edits the payment providers.

- [x] **10 — NWC secret write queue**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/10-nwc-secret-write-queue.md

This prompt runs alone in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **11 — NWC approval hardening**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/11-nwc-approval-hardening.md

This prompt runs alone in this checkout, after 10. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **12 — Payment preimage proof**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/12-payment-preimage-proof.md

This prompt runs alone in this checkout, after 11. Edit only this plan's Files. Keep the proof in the Lightning package.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **13 — Secret redaction hardening**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/13-secret-redaction-hardening.md

This prompt runs alone in this checkout, after 12. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 2 — Phone

20 through 25 run under this heading, one at a time. 20, 21, and 22 edit the session and the wallet store. 23 edits app config. 24 edits startup. 25 edits the connect screen after 21.

- [x] **20 — Clear the wallet at every session edge**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/20-mobile-session-wallet-clear.md

This prompt runs alone in this checkout, after 13. Edit only this plan's Files. Use replacingSession on setTokens, as the plan says.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **21 — Wallet setup requires sign-in**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/21-mobile-wallet-setup-sign-in.md

This prompt runs alone in this checkout, after 20. Edit only this plan's Files. Sign-in is required. Do not leave a signed-out connect path.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **22 — Bind the stored wallet to its account**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/22-mobile-wallet-account-binding.md

This prompt runs alone in this checkout, after 21. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **23 — Keep SecureStore out of Android backup**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/23-android-secure-store-backup-exclusion.md

This prompt runs alone in this checkout, after 22. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **24 — Wipe the wallet on a fresh iOS install**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/24-ios-fresh-install-wallet-wipe.md

This prompt runs alone in this checkout, after 23. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **25 — Harden the pasted connection field**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/25-mobile-paste-field-hardening.md

This prompt runs alone in this checkout, after 24. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 3 — Website

30, 31, and 32 run under this heading, one at a time.

- [x] **30 — Remove NWC config from the website**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/794-nwc-security-hardening/30-web-nwc-config-removal.md

This prompt runs alone in this checkout, after 25. Edit only this plan's Files. Leave the mobile copies of the relay setting in place.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **31 — Lint the website's secret boundary**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/31-web-secret-boundary-lint.md

This prompt runs alone in this checkout, after 30. Edit only this plan's Files. Do not run the production build.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **32 — Content-Security-Policy on the website**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/32-web-content-security-policy.md

This prompt runs alone in this checkout, after 31. Edit only this plan's Files. The stops in the plan are binding. If one fails, do not leave an enforcing policy in place.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry only when the enforcing policy shipped. When it did not, write Release notes entry: none, and name the stop that failed.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 4 — Spending limits

40 and 41 run under this heading, one at a time. Both stay on the Lightning rail.

- [x] **40 — Ask the wallet for a default budget**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/40-nwc-default-budget-request.md

This prompt runs alone in this checkout, after 32. Edit only this plan's Files. The budget is Lightning NWC only. Do not add it to packages/v4v-helpers.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **41 — Confirm a large boost on the phone**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/41-mobile-large-boost-confirmation.md

This prompt runs alone in this checkout, after 40. Edit only this plan's Files. Only the lightning rail has a threshold.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad into your final message under the heading Release notes entry.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 5 — Docs

- [x] **50 — Wallet security docs and agent rule**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/794-nwc-security-hardening/50-wallet-security-docs-and-rule.md

This prompt runs alone in this checkout, after 41. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. This plan's release scratchpad is none.

Follow the plan's Issue section. Do not run any gh write. Do not open an issue. Do not commit or push.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 6 — Close

99 runs alone, after 50.

- [x] **99 — Gate and archive**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/794-nwc-security-hardening/99-close.md

You are the last prompt. That file is the gate and the archive. Do not start product work that belongs to an earlier plan.

Do not commit or push. Do not run gh. Do not run API integration, web end-to-end, or Maestro.
```
