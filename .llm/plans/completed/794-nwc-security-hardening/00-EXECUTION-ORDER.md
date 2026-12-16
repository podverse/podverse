# 794 NWC security hardening — execution order

Every plan runs alone, in this order, in this checkout on `feature/boost-payment-methods`.
Several plans edit the same files (`nwcApproval.ts`, `AuthProvider.tsx`, `NwcConnectScreen.tsx`,
`useBoostSheetSend.ts`), so none run in parallel. Do not pass `--worktrees` or `--parallel`.

Every prompt is Cursor Grok 4.7. Fast stays off. Sign-in, the website policy, and the Lightning
budget are settled in `00-SUMMARY.md`.

| Phase | Plan | Title | Runs after |
| --- | --- | --- | --- |
| 1 — Controller and payments | 10 | NWC secret write queue | none |
| | 11 | NWC approval hardening | 10 |
| | 12 | Payment preimage proof | 11 |
| | 13 | Secret redaction hardening | 12 |
| 2 — Phone | 20 | Clear the wallet at every session edge | 13 |
| | 21 | Wallet setup requires sign-in | 20 |
| | 22 | Bind the stored wallet to its account | 21 |
| | 23 | Keep SecureStore out of Android backup | 22 |
| | 24 | Wipe the wallet on a fresh iOS install | 23 |
| | 25 | Harden the pasted connection field | 24 |
| 3 — Website | 30 | Remove NWC config from the website | 25 |
| | 31 | Lint the website's secret boundary | 30 |
| | 32 | Content-Security-Policy on the website | 31 |
| 4 — Spending limits | 40 | Ask the wallet for a default budget | 32 |
| | 41 | Confirm a large boost on the phone | 40 |
| 5 — Docs | 50 | Wallet security docs and agent rule | 41 |
| 6 — Close | 99 | Gate and archive | 50 |

Every plan: run lint, type-check, and the narrow unit tests for what it touched. No commit, push,
`gh`, issue, or pull request. API integration, web E2E, and Maestro stay with the operator and are
listed once, by plan 99.
