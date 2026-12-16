# Boost payment methods — execution order

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase edit disjoint files. In this checkout they run one at a time. Do not
pass `--parallel`.

Issue [#786](https://github.com/podverse/podverse/issues/786) is already open. NWC plans also
record [#770](https://github.com/podverse/podverse/issues/770). [#705](https://github.com/podverse/podverse/issues/705)
is superseded. Do not open another issue. Follow each plan's Issue section for the commit subject.

Opus 5.5 · high is only plans 10, 20, 50, 51, 52, 53, 54, and 90. Every other prompt is Cursor
Grok 4.7 with Fast off. Reasoning is on each prompt in `COPY-PASTA.md`.

A prompt that shares its phase does not write
`release-notes/scratchpad/feature-boost-payment-methods.md`. It puts the plan's entry in its
final message under `Release notes entry`. Plan 110 runs alone and appends its entry. Close
appends every entry that is still missing. Plans 10, 41, 50, 51, 52, 53, 54, 60, and 130 have
no entry.

R95 is Close. Every other ledger row maps to at least one numbered plan in `00-SUMMARY.md`.

## Phase 1 — Model, invoice check, sign-in, agreement helper and draft, catalog, store notes

Runs after none. Seven prompts.

- **10** `10-payment-method-model.md`. Rows R1, R4, R5, R6, R17, R18, R31, R33, R66, R67, R68, R69, R70, R71, R77, R82, R88, R94.
  Owns `packages/v4v-helpers/src/boostRails.ts`, `boostPaymentMethods.ts`, `boostPaymentMethodSelection.ts`, their tests, `packages/v4v-helpers/src/index.ts`, and `packages/v4v-helpers/package.json`.
- **20** `20-invoice-amount-check.md`. Rows R18, R19, R31, R33, R41.
  Owns `packages/v4v-btc-ln/src/bolt11Invoice.ts`, `payments.ts`, `sendManualBoost.test.ts`, their tests, and one export line in `packages/v4v-btc-ln/src/index.ts`.
- **30** `30-sign-in-gate.md`. Rows R18, R22, R27, R28, R29, R30, R31, R32, R33, R51, R93.
  Owns `packages/helpers/src/lib/accessTier.ts` and `accessTier.test.ts`.
- **41** `41-value-for-value-agreement-helper.md`. Rows R18, R25, R31, R33, R37, R39.
  Owns `packages/helpers/src/lib/valueForValueAgreement.ts`, its test, one export in `packages/helpers/src/index.ts`, and the subpath in `packages/helpers/package.json`.
- **43** `43-value-for-value-agreement-copy.md`. Rows R18, R21, R31, R33, R35, R64, R65.
  Owns the four Markdown files under `apps/api/legal/value-for-value-agreement/`.
- **120** `120-catalog-copy.md`. Rows R13, R18, R31, R33, R72, R74, R75, R86.
  Owns the four `packages/i18n-catalog/consumer/originals` files. Compile may add empty slots in the three override files. No other prompt edits catalogs. Runs after none because the strings are fixed in the plan.
- **130** `130-store-compliance-notes.md`. Rows R18, R19, R20, R26, R31, R33, R56, R57, R58, R59, R60, R61, R62, R63, R64, R87, R96, R97, R98, R99, R100.
  Owns no product file. The plan is the notes.

## Phase 2 — Agreement columns, connection string, WebLN

Runs after phase 1. Three prompts.

- **40** `40-value-for-value-agreement-migration.md`. Runs after 41. Rows R18, R31, R33, R36.
  Owns the next linear migration, `accountSettings.ts`, `packages/orm/src/services/account/account.ts`, `seedAccountIdentity.ts`, the migration marker in `infra/k8s/base/api/source/api.env`, `infra/k8s/base/ops/kustomization.yaml`, and the baseline archives `make db_regen_linear_baseline` rewrites.
- **50** `50-nwc-connection-string.md`. Runs after 20. Rows R18, R19, R31, R33, R47.
  Owns `nwcConnectionString.ts`, its test, and one more export in `packages/v4v-btc-ln/src/index.ts`. Keeps plan 20's bolt11 export.
- **60** `60-webln-adapter.md`. Runs after 10. Rows R14, R15, R17, R18, R31, R33, R71.
  Owns `apps/web/src/utils/value/webln.ts` and `webln.test.ts`.

## Phase 3 — Agreement API, secret storage, encryption, redaction

Runs after phase 2. Four prompts.

- **42** `42-value-for-value-agreement-endpoint.md`. Runs after 40, 41, and 43. Rows R18, R24, R31, R33, R34, R35, R36, R38, R40, R51, R52.
  Owns the legal route, MetaBoost refusal, public config, OpenAPI, the agreement version env lines, and the website runtime-config keys for `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION`. Adds those version lines to `api.env` and does not change plan 40's migration marker. Owns `apps/api/openapi.yml` in this phase.
- **51** `51-nwc-secret-storage.md`. Runs after 10 and 50. Rows R18, R19, R26, R31, R33, R42, R43, R44, R46, R53, R54, R55, R78, R80, R81, R84, R91.
  Owns the phone and website secret stores, `prefsStore.ts`, and the session-clear edits in `AuthProvider.tsx`, `signOutThisBrowser.ts`, `AuthSessionChecker.tsx`, and `ModalAuthLogin.tsx`.
- **53** `53-nwc-encryption.md`. Runs after 50. Rows R18, R19, R31, R33, R49.
  Owns `nwcEncryption.ts`, its test, `packages/v4v-btc-ln/package.json`, `apps/mobile/fdroid/DRIFT.md`, and one export in `packages/v4v-btc-ln/src/index.ts`. Keeps the bolt11 and connection-string exports.
- **54** `54-nwc-secret-redaction.md`. Runs after 50. Rows R18, R19, R31, R33, R44, R45.
  Owns `syncEventLog.ts`, `syncEventLogRepository.ts`, `debugTrace.ts`, and their tests.

## Phase 4 — Agreement gates and NWC approval

Runs after phase 3. Three prompts. Plan 52 also waits for plan 42 because they edit the same website config files. Plan 52's Runs after list does not name 42. The phase order does.

- **44** `44-value-for-value-agreement-mobile.md`. Runs after 42. Rows R18, R23, R25, R31, R33, R39, R40, R51.
  Owns `accountConsentPhase.ts`, `TermsAcceptanceProvider.tsx`, `ValueForValueAgreementBody.tsx`, and `syncAccountPrefs.ts`.
- **45** `45-value-for-value-agreement-web-gate.md`. Runs after 42 and 43. Rows R18, R23, R25, R31, R33, R51.
  Owns `ValueForValueAgreementGate.tsx`, `AppChrome.tsx`, `valueForValueAgreementRequired.ts`, `tools/web/seed-e2e.mjs`, `apps/web/e2e/helpers/legalConsent.ts`, `value-for-value-agreement.spec.ts`, and one line in `makefiles/local/e2e-spec-order-web.txt`.
- **52** `52-nwc-approval.md`. Runs after 51 and 53, and after 42 for the shared website files. Rows R2, R14, R15, R18, R19, R31, R33, R48, R71, R77, R84, R85, R89.
  Owns `nwcApproval.ts`, the `nwcPaymentProvider.ts` stub, the relay env on phone and website, and the approval export in `packages/v4v-btc-ln/src/index.ts`. Keeps plan 42's `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION` lines on `apps/web/src/config/index.ts`, `runtime-config.ts`, `apps/web/sidecar/src/server.ts`, `apps/web/sidecar/.env.example`, and `infra/k8s/base/web/source/web-sidecar.env`. Keeps the bolt11, connection-string, and encryption exports.

## Phase 5 — Connect screen and Lightning payment

Runs after phase 4. Two prompts.

- **55** `55-nwc-connect-screen.md`. Runs after 52. Rows R3, R18, R19, R26, R31, R33, R71, R79, R89, R90.
  Owns `NwcConnectScreen.tsx`, both NWC controllers, `nwcCallbackPath.ts`, the connect route in `apps/mobile/src/navigation/index.tsx` and `notificationStack.ts`, `NwcConnectPanel.tsx`, `v4v-nwc-connect.yaml`, and the disconnect calls on the session-clear files plan 51 already edits.
- **90** `90-nwc-lightning-payment.md`. Runs after 10, 20, and 52. Rows R2, R14, R15, R18, R19, R31, R33, R50, R84, R86, R92, R94.
  Owns `nwcKeysendTlv.ts`, `nwcPaymentProvider.ts`, `nwcPaymentProvider.test.ts`, and the `getPaymentProvider` edit in `nwcApproval.ts`. Does not edit `packages/v4v-btc-ln/src/index.ts`.

## Phase 6 — Alby removal and website settings

Runs after phase 5. Two prompts.

- **56** `56-nwc-alby-removal.md`. Runs after 51 and 55. Rows R18, R31, R33, R77, R90, R91.
  Owns the Alby source files it deletes or stubs, the Alby env removal, `scripts/mobile/dev-e2e.sh`, `apps/mobile/e2e/HOW-TO-RUN.md`, and the Alby import edit in `navigation/index.tsx` and `notificationStack.ts`. Keeps plan 55's connect route and callback, and plan 52's relay env keys.
- **70** `70-value-for-value-settings.md`. Runs after 10, 41, 45, 51, 55, and 60. Rows R11, R16, R18, R23, R31, R33, R73, R76.
  Owns `/settings/value-for-value`, `routes.ts`, `Settings.tsx`, `routeSeoPolicy.ts`, `boostPaymentMethodPreference.ts`, `settings-value-for-value.spec.ts`, and one inserted line under plan 45's line in `makefiles/local/e2e-spec-order-web.txt`.

## Phase 7 — Phone setup and website boost form

Runs after phase 6. Two prompts.

- **80** `80-mobile-value-for-value-setup.md`. Runs after 10, 41, 44, 51, 55, and 56. Rows R3, R11, R16, R18, R23, R31, R33, R57, R63, R73, R76, R79, R90.
  Owns `ValueProvidersScreen.tsx`, the setup view and preference modules, one export in `nwcController.ts`, the More item in `navigation/index.tsx`, and `v4v-providers.yaml`. Keeps plan 55's connect route and plan 56's Alby edit.
- **100** `100-website-boost-form.md`. Runs after 10, 30, 41, 45, 55, 60, 70, and 90. Rows R7, R8, R9, R10, R11, R12, R13, R16, R18, R22, R23, R28, R31, R33, R50, R51, R56, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93, R96.
  Owns `apps/web/src/components/Boost/**` listed in the plan, `Modals.tsx`, and the three boost Playwright specs.

## Phase 8 — Mobile boost sheet

Runs after phase 7. One prompt.

- **110** `110-mobile-boost-sheet.md`. Runs after 10, 20, 30, 41, 42, 44, 51, 80, and 90. Rows R7, R8, R9, R10, R11, R12, R13, R16, R17, R18, R22, R23, R28, R31, R33, R50, R51, R56, R57, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93, R96.
  Owns `BoostSheet.tsx`, `boostFormModel.ts`, `useBoostSheetSend.ts`, `useBoostSheet.tsx`, their tests, and `apps/mobile/e2e/boost-send.yaml`. Does not edit `navigation/index.tsx`. Appends its release-notes entry because it runs alone.

## Phase 9 — Archive

- **Close**. Runs alone, after 110.
  Appends every missing scratchpad entry, writes `proposed-reply.md` for R95, runs the lint, type-check, build, and unit gate and fixes until it passes, then moves `.llm/plans/active/786-boost-payment-methods/` to `.llm/plans/completed/786-boost-payment-methods/`. Does not post or close issues 786, 770, or 705.

## Why these prompts are not in one phase

- `packages/v4v-btc-ln/src/index.ts` is edited by 20, then 50, then 53, then 52. Plan 90 does not edit it.
- `nwcApproval.ts` and `nwcPaymentProvider.ts` are created by 52 and finished by 90.
- `infra/k8s/base/api/source/api.env` is the migration marker in 40 and the agreement version lines in 42.
- Plan 42 and plan 52 both edit `apps/web/src/config/index.ts`, `apps/web/src/config/runtime-config.ts`, `apps/web/sidecar/src/server.ts`, `apps/web/sidecar/.env.example`, and `infra/k8s/base/web/source/web-sidecar.env`. 42 adds `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION`. 52 adds `NEXT_PUBLIC_NWC_RELAY_URL` and keeps 42's lines. They share no Runs-after edge, so phase 4 places 52 after 42.
- Session clear files (`AuthProvider.tsx`, `signOutThisBrowser.ts`, `AuthSessionChecker.tsx`, `ModalAuthLogin.tsx`) are edited by 51, then 55.
- `apps/mobile/src/navigation/index.tsx` and `notificationStack.ts` are edited by 55, then 56, then 80.
- `apps/mobile/src/config/env.ts`, `config/index.ts`, `.env.example`, and `fdroid/build.env.example` are edited by 52, then 56.
- `apps/mobile/src/v4v/nwc/nwcController.ts` is created by 55. Plan 80 adds one export.
- `makefiles/local/e2e-spec-order-web.txt` is edited by 45, then 70.
- Plan 110 waits for 80 because the sheet calls the setup navigation 80 adds.
- Plan 100 waits for 70 because Set Up opens the settings route 70 adds.
- Catalog JSON is only plan 120. `apps/api/openapi.yml` is only plan 42.

## Rows

Every ledger row except R95 maps to a numbered plan above. R95 is Close.
R18, R31, and R33 are on every numbered plan.
