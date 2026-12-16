# Boost payment methods — copy-pasta prompts

Issue: https://github.com/podverse/podverse/issues/786

## How to use

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one heading have disjoint files. In this checkout they run one at a time. Do not
pass `--parallel`. Fast stays off.

Select the **Cursor model** and **Reasoning** in the Cursor UI before pasting a prompt. The lines
above each fence are that selection. They are not part of the paste.

**Run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run 786-boost-payment-methods`

A prompt that shares its heading does not write
`release-notes/scratchpad/feature-boost-payment-methods.md`. It puts the plan's entry in its
final message under `Release notes entry`. Prompt 110 runs alone and appends its entry. Close
appends every entry that is still missing.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Opus 5.5 | high | Shared payment-method model every other prompt builds on |
| 20 | Opus 5.5 | high | Invoice amount check before payment |
| 30 | Cursor Grok 4.7 | extra high | Sign-in gate other prompts call |
| 40 | Cursor Grok 4.7 | extra high | Persisted agreement columns |
| 41 | Cursor Grok 4.7 | high | Consent helper following Taste Profile |
| 42 | Cursor Grok 4.7 | high | Agreement endpoint and MetaBoost refusal |
| 43 | Cursor Grok 4.7 | high | Agreement markdown, wording already fixed |
| 44 | Cursor Grok 4.7 | high | Mobile consent phase |
| 45 | Cursor Grok 4.7 | high | Website agreement gate |
| 50 | Opus 5.5 | high | Connection-string parse, a credential |
| 51 | Opus 5.5 | high | NWC secret storage |
| 52 | Opus 5.5 | high | NWC approval, the secret stays on the device |
| 53 | Opus 5.5 | high | NWC encryption choice |
| 54 | Opus 5.5 | high | Redact the connection secret from logs |
| 55 | Cursor Grok 4.7 | high | Connect screen on both surfaces |
| 56 | Cursor Grok 4.7 | extra high | Drops stored Alby tokens |
| 60 | Cursor Grok 4.7 | high | WebLN adapter |
| 70 | Cursor Grok 4.7 | high | Website Value for Value settings |
| 80 | Cursor Grok 4.7 | high | Phone Value for Value list |
| 90 | Opus 5.5 | high | NWC payment mapping and keysend TLV |
| 100 | Cursor Grok 4.7 | high | Website boost form |
| 110 | Cursor Grok 4.7 | high | Mobile boost sheet |
| 120 | Cursor Grok 4.7 | medium | Catalog strings, wording already fixed |
| 130 | Cursor Grok 4.7 | medium | Store notes already written |
| Close | Cursor Grok 4.7 | high | Scratchpad, reply, full gate, archive |

## Phase 1 — Model, invoice check, sign-in, agreement helper and draft, catalog, store notes

10, 20, 30, 41, 43, 120, and 130 run under this heading. Runs after none.

- 10 owns `packages/v4v-helpers`.
- 20 owns the bolt11 decoder, `payments.ts`, and one export in `packages/v4v-btc-ln/src/index.ts`.
- 30 owns `accessTier.ts` and its test.
- 41 owns the agreement helper, one helpers barrel export, and the helpers package subpath.
- 43 owns the four agreement Markdown files.
- 120 owns the consumer catalog originals.
- 130 owns no file.

- [x] **10 — Shared boost rail and payment-method model**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/10-payment-method-model.md

Prompts 20, 30, 41, 43, 120, and 130 run under this heading, one at a time. Edit only this plan's Files. Do not edit packages/v4v-btc-ln, packages/helpers, apps, or packages/i18n-catalog.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **20 — Invoice amount check**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/20-invoice-amount-check.md

Prompts 10, 30, 41, 43, 120, and 130 run under this heading, one at a time. Edit only this plan's Files. Do not edit packages/v4v-helpers, packages/helpers, apps, or packages/i18n-catalog.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **30 — Sign-in gate for boost**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/786-boost-payment-methods/30-sign-in-gate.md

Prompts 10, 20, 41, 43, 120, and 130 run under this heading, one at a time. Edit only accessTier.ts and accessTier.test.ts. Do not edit the helpers barrel, boost forms, or catalogs.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **41 — Value for Value agreement helper**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/41-value-for-value-agreement-helper.md

Prompts 10, 20, 30, 43, 120, and 130 run under this heading, one at a time. Edit only this plan's Files. Do not edit accessTier.ts.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **43 — Value for Value agreement draft**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/43-value-for-value-agreement-copy.md

Prompts 10, 20, 30, 41, 120, and 130 run under this heading, one at a time. Edit only the four Markdown files under apps/api/legal/value-for-value-agreement/. Do not edit catalogs or routes.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **120 — Catalog copy for payment methods**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/786-boost-payment-methods/120-catalog-copy.md

Prompts 10, 20, 30, 41, 43, and 130 run under this heading, one at a time. Edit only the four consumer originals. Do not edit overrides by hand, and do not edit shared, management, or mobile catalogs.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **130 — Store compliance notes**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/786-boost-payment-methods/130-store-compliance-notes.md

Prompts 10, 20, 30, 41, 43, and 120 run under this heading, one at a time. Edit nothing. The notes in this plan are the deliverable. Do not create a file. Do not edit product code, tests, catalogs, DRIFT.md, or 00-SUMMARY.md.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters.
```

## Phase 2 — Agreement columns, connection string, WebLN

40, 50, and 60 run under this heading, after phase 1.

- 40 owns the migration, the account columns, and the migration marker in `api.env`.
- 50 owns the connection-string parser and one export in `packages/v4v-btc-ln/src/index.ts`.
- 60 owns `webln.ts` and its test.

- [x] **40 — Value for Value agreement columns**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/786-boost-payment-methods/40-value-for-value-agreement-migration.md

Prompts 50 and 60 run under this heading, one at a time. Edit only this plan's Files. Do not edit packages/v4v-btc-ln or apps/web/src/utils/value/webln.ts.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **50 — NWC connection string**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/50-nwc-connection-string.md

Prompts 40 and 60 run under this heading, one at a time. Edit only this plan's Files. Keep export * from './bolt11Invoice.js' in packages/v4v-btc-ln/src/index.ts. Add the connection-string export beside it. Do not edit payments.ts or the migration files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **60 — WebLN payment-method adapter**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/60-webln-adapter.md

Prompts 40 and 50 run under this heading, one at a time. Edit only webln.ts and webln.test.ts. Do not edit useBoostPayments.ts, NWC files, or catalogs.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 3 — Agreement API, secret storage, encryption, redaction

42, 51, 53, and 54 run under this heading, after phase 2.

- 42 owns the agreement API, OpenAPI, and the agreement version env lines.
- 51 owns secret storage and the first session-clear edits.
- 53 owns NWC encryption, `packages/v4v-btc-ln/package.json`, and `DRIFT.md`.
- 54 owns the phone log redaction.

- [x] **42 — Value for Value agreement API**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/42-value-for-value-agreement-endpoint.md

Prompts 51, 53, and 54 run under this heading, one at a time. Edit only this plan's Files. You own apps/api/openapi.yml in this phase. Plan 40 already set the migration marker in infra/k8s/base/api/source/api.env. Add the agreement version lines and do not change that marker. Do not edit NWC files or accessTier.ts.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **51 — NWC secret storage**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/51-nwc-secret-storage.md

Prompts 42, 53, and 54 run under this heading, one at a time. Edit only this plan's Files. Do not edit packages/v4v-btc-ln, the agreement routes, or apps/api/openapi.yml.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **53 — NWC encryption**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/53-nwc-encryption.md

Prompts 42, 51, and 54 run under this heading, one at a time. Edit only this plan's Files. In packages/v4v-btc-ln/src/index.ts keep the bolt11 export and the connection-string export. Add the encryption export. Do not edit payments.ts, secret storage, or apps/api/openapi.yml.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **54 — NWC secret redaction**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/54-nwc-secret-redaction.md

Prompts 42, 51, and 53 run under this heading, one at a time. Edit only this plan's Files. Do not edit packages/v4v-btc-ln, AuthProvider.tsx, or catalogs.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 4 — Agreement gates and NWC approval

44, 45, and 52 run under this heading, after phase 3. Plan 52 also follows plan 42 on the shared website config files.

- 44 owns the mobile consent phase and `TermsAcceptanceProvider.tsx`.
- 45 owns the website agreement gate, the seed accounts, and the first spec-order line.
- 52 owns NWC approval, the payment-provider stub, and the relay env. It keeps plan 42's agreement version lines.

- [x] **44 — Value for Value agreement on mobile**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/44-value-for-value-agreement-mobile.md

Prompts 45 and 52 run under this heading, one at a time. Edit only this plan's Files. Do not edit BoostSheet.tsx, navigation/index.tsx, website config, or packages/v4v-btc-ln.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **45 — Value for Value agreement on the website**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/45-value-for-value-agreement-web-gate.md

Prompts 44 and 52 run under this heading, one at a time. Edit only this plan's Files. Do not edit mobile terms, NWC files, or boost form files.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **52 — NWC approval**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/52-nwc-approval.md

Prompts 44 and 45 run under this heading, one at a time. Edit only this plan's Files. Do not edit the agreement gate or TermsAcceptanceProvider.tsx.

Plan 42 already added NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION on apps/web/src/config/index.ts, apps/web/src/config/runtime-config.ts, apps/web/sidecar/src/server.ts, apps/web/sidecar/.env.example, and infra/k8s/base/web/source/web-sidecar.env. Keep those lines. Add NEXT_PUBLIC_NWC_RELAY_URL beside them.

In packages/v4v-btc-ln/src/index.ts keep the bolt11, connection-string, and encryption exports. Add the approval and provider exports.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 5 — Connect screen and Lightning payment

55 and 90 run under this heading, after phase 4.

- 55 owns the connect screen, both controllers, the connect route, and the disconnect calls on the session-clear files.
- 90 owns the NWC payment provider and the keysend TLV mapping.

- [x] **55 — NWC connect screen**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/55-nwc-connect-screen.md

Prompt 90 runs under this heading, one at a time. Edit only this plan's Files. Do not edit nwcPaymentProvider.ts, nwcApproval.ts, or packages/v4v-btc-ln/src/index.ts.

Plan 51 already clears wallet storage in AuthProvider.tsx, signOutThisBrowser.ts, AuthSessionChecker.tsx, and ModalAuthLogin.tsx. Keep those clears. Add disconnect on the same paths.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **90 — NWC Lightning payment**

**Cursor model:** Opus 5.5 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/90-nwc-lightning-payment.md

Prompt 55 runs under this heading, one at a time. Edit only this plan's Files. Do not edit payments.ts, bolt11Invoice.ts, secret storage, connect screens, package.json, or DRIFT.md.

Do not add a line to packages/v4v-btc-ln/src/index.ts. Keep every export that is already there, including bolt11, the connection string, encryption, and nwcApproval. Replace createNwcPaymentProvider and keep that export name. Change nwcApproval.ts only at getPaymentProvider.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 6 — Alby removal and website settings

56 and 70 run under this heading, after phase 5.

- 56 owns the Alby source removal and the Alby env keys.
- 70 owns `/settings/value-for-value` and the second spec-order line.

- [x] **56 — Remove Alby OAuth**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/786-boost-payment-methods/56-nwc-alby-removal.md

Prompt 70 runs under this heading, one at a time. Edit only this plan's Files. Do not edit ValueProvidersScreen.tsx, the website settings page, or DRIFT.md.

Plan 55 already registered the connect route and the nwc/callback deep link in apps/mobile/src/navigation/index.tsx and notificationStack.ts. Keep those. Plan 52 already added the relay env keys in apps/mobile/src/config/env.ts, config/index.ts, .env.example, and fdroid/build.env.example. Keep those keys. Remove the Alby keys.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **70 — Website Value for Value settings**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/70-value-for-value-settings.md

Prompt 56 runs under this heading, one at a time. Edit only this plan's Files. Do not edit mobile files, webln.ts, NwcConnectPanel.tsx, or nwcController.ts.

makefiles/local/e2e-spec-order-web.txt already has plan 45's line. Insert one line under it. Do not reorder that line.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 7 — Phone setup and website boost form

80 and 100 run under this heading, after phase 6.

- 80 owns `ValueProvidersScreen.tsx`, the More item, and one export on the phone NWC controller.
- 100 owns the website boost form and its Playwright specs.

- [x] **80 — Mobile Value for Value setup**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/80-mobile-value-for-value-setup.md

Prompt 100 runs under this heading, one at a time. Edit only this plan's Files. Do not edit website files, boost sheet files, or apps/mobile/src/v4v/alby.

Plan 55 registered MoreNwcConnect and the nwc/callback route. Plan 56 edited the Alby import path in navigation/index.tsx. Keep both. In nwcController.ts add one export only. Do not change connect, disconnect, storage, or the callback.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **100 — Website boost form**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/100-website-boost-form.md

Prompt 80 runs under this heading, one at a time. Edit only this plan's Files. Do not edit webln.ts, NWC modules, accessTier.ts, the agreement helper, payments.ts, the settings page, mobile files, or catalogs.

Do not edit release-notes/scratchpad/feature-boost-payment-methods.md or release-notes/scratchpad.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 8 — Mobile boost sheet

110 runs alone, after phase 7. It owns the boost sheet, its send hook, and `apps/mobile/e2e/boost-send.yaml`.

- [x] **110 — Mobile boost sheet**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/110-mobile-boost-sheet.md

You run alone in this phase. Edit only this plan's Files. Do not edit navigation/index.tsx, ValueProvidersScreen.tsx, NWC modules, accessTier.ts, catalogs, or website files.

Append this plan's release scratchpad entry to release-notes/scratchpad/feature-boost-payment-methods.md. Create that file when it is not there. Do not edit release-notes/scratchpad/README.md or release-notes/scratchpad.md. Do not change any other entry.

Follow the plan's Issue section. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 9 — Archive

Close runs alone, after 110. It appends the scratchpad entries the shared phases left in their final messages, writes the ticket reply, runs the gate, and moves the set.

- [x] **Close — Archive the set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/786-boost-payment-methods/00-EXECUTION-ORDER.md

You are the last prompt. That file is the phase order. Do not start product work that belongs to an earlier plan.

Append every missing release-notes entry to release-notes/scratchpad/feature-boost-payment-methods.md. Create that file when it is not there. Do not edit release-notes/scratchpad/README.md or release-notes/scratchpad.md. Read the final messages in .artifacts/plan-runner/786-boost-payment-methods/. Append each Release notes entry that is real text, in this order. Skip an entry that is none. Skip a heading that is already in the file. When a final message has no entry, append that plan's release scratchpad section. These plans have none: 10, 41, 50, 51, 52, 53, 54, 60, 130. Plan 110 may already have appended its entry.

Expected headings:

- Lightning invoice amount check (plan 20)
- Boost requires a signed-in account (plan 30)
- Value for Value agreement text (plan 43)
- Payment method copy (plan 120)
- Value for Value agreement on the account (plan 40)
- Value for Value agreement on the API (plan 42)
- Value for Value agreement after sign-in on mobile (plan 44)
- Value for Value agreement after sign-in on the website (plan 45)
- Nostr Wallet Connect (plan 55)
- NWC Lightning payment (plan 90)
- Alby OAuth removal (plan 56)
- Value for Value settings on the website (plan 70)
- Value for Value setup on the phone (plan 80)
- Website boost form (plan 100)
- Mobile boost sheet (plan 110)

Write proposed-reply.md in this set. A few sentences for the people in the thread, with no file names or plan names. Repeat that reply in your final message inside a fenced text block. Do not post it. Do not recommend posting or closing. That recommendation waits until this change is merged into develop, and then it covers comments and closes for 786 and 770, and the close of 705 as superseded.

Before you archive, run this gate from the repo root and fix until it passes. Root test:unit does not reach apps/mobile, so the mobile unit command is part of the gate:

npm run lint:build:fix
npm run lint
npm run type-check
npm run build
npm run test:unit
npm --prefix apps/mobile run test

Do not commit or push. Do not run gh. Do not run API integration, web end-to-end, or Maestro.

After the gate passes, move the whole set:

mv .llm/plans/active/786-boost-payment-methods .llm/plans/completed/

Do not tick checkboxes. The runner ticks them after you finish.

End your response with the cumulative verification for the whole set. Assume no earlier prompt was tested by the operator. The gate above already ran lint, type-check, build, and unit tests, so leave those out. Two fenced bash blocks, and the blocks must parse in fish. Do not use a heredoc, a VAR=value prefix, or double brackets. Do not put a leave-running server in either block.

Above the first block, say it is the Podverse Root tab. The commands are:

node scripts/check-test-requirements.mjs && npm run test -w apps/api -- src/test/legal-value-for-value-agreement.test.ts src/test/account-settings.test.ts src/test/external-services-and-meta.test.ts src/test/public-client-config.integration.test.ts src/test/api-key-routes-denied.integration.test.ts src/test/api-key-routes-settings-notifications-history.integration.test.ts src/test/account-data-export-listening-data.integration.test.ts
make e2e_test_web_report_spec SPEC=e2e/value-for-value-agreement.spec.ts,e2e/settings-value-for-value.spec.ts,e2e/boost-payment-methods.spec.ts,e2e/boost-signed-out-form.spec.ts,e2e/boost-eligibility.spec.ts
open .artifacts/e2e-reports/latest/index.html

Above the second block, say it is the Podverse Mobile Maestro tab. Say these flows are API-backed, so Podverse Mobile E2E Metro, Podverse Mobile E2E API, and Podverse Mobile E2E iOS or Podverse Mobile E2E Android must already be up, and Podverse Mobile Metro must be stopped first. Point at apps/mobile/e2e/HOW-TO-RUN.md. The commands are:

npm run mobile:e2e:test -- v4v-nwc-connect,v4v-providers,boost-send
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html
```
