**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 100 — Website boost form

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan calls the NWC controller and does not implement NWC, so it does not cite #770. Do not open another issue.

## Rows

R7, R8, R9, R10, R11, R12, R13, R16, R18, R22, R23, R28, R31, R33, R50, R51, R56, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93, R96

## Runs after

10, 30, 41, 45, 55, 60, 70, 90

## Files

apps/web/src/components/Boost/hooks/useBoostSelection.ts
apps/web/src/components/Boost/hooks/useBoostRecipients.ts
apps/web/src/components/Boost/hooks/useBoostPayments.ts
apps/web/src/components/Boost/BoostForm.tsx
apps/web/src/components/Boost/BoostFormBase.tsx
apps/web/src/components/Boost/BoostAppDonateForm.tsx
apps/web/src/components/Boost/BoostPaymentMethodRow.tsx
apps/web/src/components/Boost/boostFormDraft.ts
apps/web/src/components/Boost/boostFormDraft.test.ts
apps/web/src/components/Boost/BoostFormDraftResume.tsx
apps/web/src/components/Modals/Modals.tsx
apps/web/e2e/boost-payment-methods.spec.ts
apps/web/e2e/boost-signed-out-form.spec.ts
apps/web/e2e/boost-eligibility.spec.ts

## Tests

Unit tests in `boostFormDraft.test.ts` for the draft parser. No API integration test. No Maestro flow. No operator command.

- `parseBoostFormDraft(null)`, `''`, `'[]'`, `'nope'`, and `'{}'` return null.
- A valid JSON object round-trips through `serializeBoostFormDraft`. `channelIdText: ''` is valid.
- An extra `secret` field is dropped. A non-finite amount, or an `itemIdText` that is not a string or null, returns null. The functions do not throw.

Playwright, in the new spec and the two updated specs below. Do not add a PayPal seed channel. Do not tap a wallet connect control, and do not paste a connection string.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Website boost form

- Surfaces: web
- Change: The boost form lists WebLN and Nostr Wallet Connect on Lightning, shows whether the selected method is connected, and opens Value for Value settings from Set Up. A signed-out listener is asked to log in before a creator boost is paid. A signed-in listener accepts the current Value for Value agreement before that payment. The amount and the message stay in place through setup.
- Who notices: listeners who open Boost on the website
- Operator steps: none
```

## What this change does

The website boost form uses plan 10's rail tabs and method row, plan 30's sign-in gate, plan 41's `isValueForValueAgreementAllowed`, plan 60's `weblnPaymentMethodAdapter`, and plan 55's `getWebsiteNwcController`. Set Up and Reconnect go to plan 70's route. They do not call `connect()` on the form. The settings page is where WebLN `connect()` and the NWC panel run.

Do not edit `webln.ts`, `nwcController.ts`, `accessTier.ts`, the agreement helper, `payments.ts`, the settings page, `routes.ts`, `localStorage.ts`, mobile files, or catalog JSON. Do not edit `BoostFormFields.tsx`. Name and message editability stay as they are: `nameMessageFieldsDisabled` still includes `!isLoggedIn`, and `BoostFormBase` still passes `isLoggedIn={loggedInAccount !== null}`.

`#787` owns the tier table and the shape of `evaluateFeatureAccess`. Do not edit those. Do not add membership, Premium, Trial, renew, or buy wording. Login copy stays `authentication.login_required`.

R56 is settled in the first review (R96). Keep the message field, the sender name, and the MetaBoost post. The message is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service. Do not hide the field. Do not leave the feature switch unset because of this message. Do not change the field or the post because of the store question.

## Rail tabs

`useBoostSelection` drops `getValueKey`, `mergeLightningChannelValues`, `mergeLightningItemValues`, `buildButtonTabs`, and `getSelectedValueCurrencyCode`. Call `buildBoostRailTabs`, `resolveBoostRailTab`, `boostRailLabelKey`, `boostRailCurrencyCode`, and `boostRailTabRecipientTypes` from `@podverse/v4v-helpers`.

The hook takes a root translator, `(key: string) => string`, from `useTranslations()` with no namespace. `BoostForm` passes that translator. A tab whose `boostRailLabelKey` is null is left out. A shown tab's label is `t(labelKey)`. Do not pass `value.types…` through `useTranslations('value')`.

`selectedValueKey` is the rail key. `selectedChannelValue` is `tab.channelValue`. `selectedItemValue` is `tab.itemValue` or undefined. Also return `channelRecipients`, `itemRecipients`, and `recipientTypes` from the tab. Do not pair a tab with `itemValues[0]` when the item has no value on that rail. Plan 10 already dropped that fallback.

`metaBoost` still uses `resolveMetaBoostFromApiValueMetadata` and `isPodverseMetaBoostCurrencySupported`. The currency code is `boostRailCurrencyCode(selectedValueKey)`.

`BoostForm` passes the recipient arrays into `BoostFormBase`. `useBoostRecipients` takes `channelRecipients` and `itemRecipients`. When an array is passed, including an empty one, use it. Do not read `channel_value_recipients` or `item_value_recipients` off the value DTO for that side. A merged Lightning tab keeps every recipient only on those arrays. Donate does not pass the arrays, and `includeCreatorRecipients` stays false there.

The donate page keeps its one tab, `DONATE_APP_BOOST_VALUE_KEY`, and `denominationTypeKeyOverride` of `'lightning'`. Its payment rail is `'lightning'`, not the donate key. `BoostFormBase` uses `selectedValueKey` as the rail when `boostPaymentScope` is `creator_only`, and `'lightning'` when it is `app_only`.

## Method chips and status

New `BoostPaymentMethodRow` renders under the rail tabs and above `BoostFormFields`, while the form inputs are showing.

Subscribe in that module, not inside render closures:

```ts
useSyncExternalStore(
  weblnPaymentMethodAdapter.subscribe,
  weblnPaymentMethodAdapter.getState,
  () => BOOST_PAYMENT_STATE_CHECKING
)
```

Import `weblnPaymentMethodAdapter` from `apps/web/src/utils/value/webln.ts`. Do not call `createWeblnPaymentMethodAdapter`.

NWC must not build the controller during server render:

```ts
const subscribeWebsiteNwc = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }
  return getWebsiteNwcController().subscribe(onChange);
};

const getWebsiteNwcState = (): BoostPaymentMethodState => {
  if (typeof window === 'undefined') {
    return BOOST_PAYMENT_STATE_CHECKING;
  }
  return getWebsiteNwcController().getState();
};
```

Those two functions stay at module scope. Import `getWebsiteNwcController` from `apps/web/src/utils/value/nwcController.ts`. If that export is missing, stop. Do not edit that file, and do not call `createNwcController`.

`stateOf` switches on `'webln'` and `'nwc'` and ends with `const unexpected: never = key`. Methods come from `boostPaymentMethodsForRail(rail, 'web')`.

Prefs start as `{}`. An effect on mount calls `readBoostPaymentMethodPreferences` and `setPrefs`. Do not read storage during render. `preferredBoostPaymentMethodKey(prefs, rail)` is the preferred key. `buildBoostPaymentMethodRow` returns the chips and the selected chip. Both surfaces use that function, so the same states pick the same method.

`ChipRow` from `@podverse/ui`. `testId="boost-payment-methods"`. `ariaLabel` is `value.payment_methods.methods_label`. Each item's label is the root translator on `chip.labelKey`. `selectedKey` is the row's selected key. `onSelect` calls `writePreferredBoostPaymentMethod(rail, key)`. A ref returns immediately on a second click. On `saved: true`, `setPrefs(result.prefs)`. On `saved: false`, `showToast(t('value.payment_methods.default_error'), 'error')` from `apps/web/src/components/Toast/Toast`. Do not write the preference under `donate-app-lightning`. Do not touch the storage key except through those two functions.

The selected chip's `display` comes from `boostPaymentMethodDisplay`. Show one status for that chip:

| `tone` | What shows |
| --- | --- |
| `pending` | `LoadingSpinner` from `@podverse/ui` and `value.payment_methods.status.checking`. The wrapper is `aria-busy="true"`. No Set Up and no Reconnect. |
| `connected` | `StatusBadge` `variant="success"` with `value.payment_methods.status.connected`. No action button. |
| `reconnect` | `StatusBadge` `variant="warning"` with `value.payment_methods.status.reconnect`, then Reconnect. |
| `not_connected` | `StatusBadge` `variant="neutral"` with `value.payment_methods.status.not_connected`, then Set Up. |
| `unavailable` | No chip uses this tone. `buildBoostPaymentMethodRow` omits `unavailable_here`. |

The status wrapper is `aria-live="polite"` and `data-testid="boost-payment-method-status"`. The badge text is the status. Do not add a color class. Do not show WebLN's error sentences or `value.nwc.*` on this form. Those stay on the settings page. `error` is already "Not Connected" plus Set Up through `boostPaymentMethodDisplay`.

Set Up and Reconnect are one `Button` `type="button"`, `data-testid="boost-payment-method-setup"`, labels `value.payment_methods.action.set_up` and `value.payment_methods.action.reconnect`. Both run the same navigation. Do not call `connect()`, `connectWithUri`, or `openAlbyHub`.

When the row's selected chip is null, the rail has no method on the website. Render one `Button` `type="button"` whose accessible name is the rail label (`boostRailLabelKey`, root translator). `data-testid="boost-payment-method-unavailable"`. It is not disabled. `onClick` calls `showToast(t('value.payment_methods.rail_not_available'), 'warning')`. Do not write storage, do not navigate, and do not show a standing caption.

The amount, name, message, and recipient list stay visible when the method is not connected. A connected method does not hide the chips or the status. The green badge is how the listener sees that it is enabled.

## Set up returns to the same form

`ROUTES.VALUE_FOR_VALUE` is `/settings/value-for-value` from plan 70. Push `` `${ROUTES.VALUE_FOR_VALUE}?from=boost` `` with `useRouter` from `next/navigation`. Do not put the amount, the message, the name, or a secret in the query.

Before the push, write `sessionStorage` key `podverse.boost.form_draft`. The JSON is `{ channelIdText, itemIdText, creatorAmount, appAmount, senderName, message }`. Creator boost uses `channel.id_text` and `item?.id_text ?? null`. Donate uses `channelIdText: ''` and `itemIdText: null`. Then, for a creator boost only, `setModalBoost({ channel: null, item: null })`. Donate has no modal to close.

`boostFormDraft.ts` exports `BOOST_FORM_DRAFT_KEY`, `parseBoostFormDraft`, and `serializeBoostFormDraft`. Parse returns null for null, bad JSON, an array, or a non-object. It keeps a string `channelIdText`, `itemIdText` that is a string or null, finite number amounts, and string `senderName` and `message`. It drops every other field. It does not throw. If `setItem` throws, `showToast` the draft error, and still close and navigate. Do not put the thrown value in the toast or a log.

`BoostFormDraftResume` is mounted from `Modals.tsx` beside the boost modal, not inside the `modalBoost.channel !== null` condition. `Modals.tsx` gains that one mount and the import. Do not move the login modal.

The resume effect uses `usePathname`. When the pathname is `/settings/value-for-value`, clear the resume ref and return. Otherwise read the draft. A null parse of non-empty garbage removes the key and shows no toast. `channelIdText === ''` stays for the donate page. A non-empty `channelIdText` fetches `getApiRequestService().reqChannelGetByIdOrIdText`, and `reqItemGetByIdOrIdText` when `itemIdText` is a string. Then `setModalBoost({ channel, item })`. A failed item fetch opens the channel with `item: null`. A failed channel fetch removes the key, shows `value.payment_methods.draft_error`, and does not open the modal. Do not log the draft. A ref remembers the raw string for the current visit so a second effect run does not fetch twice. The settings pathname clears that ref, so the next return fetches again.

`BoostFormBase` applies a matching draft in an effect placed before the existing defaults effect. Creator matches `channel.id_text`, and matches `itemIdText` to `item?.id_text ?? null`. Donate matches `channelIdText === ''`. Apply `creatorAmount`, `appAmount`, `senderName`, and `message`, set `skipPersistAfterKeyLoadRef`, update `lastSavedRef`, set a hold ref, and remove the key. The defaults effect returns immediately when the hold ref is set, then clears it. Do not let the defaults effect overwrite the draft in that pass. `creator_only` still persists app amount as 0, and `app_only` still persists creator amount as 0.

## Submit

Every payment starts from Submit. `handleSubmitBoost` stays `submitBoost(false)`. The button does not open the login modal or the agreement by itself.

`useBoostPayments` adds the gate from plan 30, unchanged:

```ts
const showBoostLoginRequired = (): void => {
  setModalLoginRequired({
    title: null,
    message: tAuthentication('login_required'),
  });
};

const creatorBoostSendDenied = (): boolean => {
  if (boostPaymentScope === 'app_only') {
    return false;
  }
  return !evaluateFeature('boost').allowed;
};
```

`useMembershipGate().evaluateFeature`. Pass the literal `'boost'`. Read `.allowed`. Do not switch on `reason`. Do not call `tryHandleMembershipGateError`, `openGate`, `useFeatureGate`, `useAccountGate`, or `GatedFeatureNotice`. `title: null` keeps `instructions.login_required`. Omit `actionLabel`, `actionHref`, and `messageNode`.

Call `creatorBoostSendDenied` at the start of `submitBoost`, before `setIsSubmitting(true)`, and as the first statement inside the existing `try` of `sendPayments`, before `shouldSkipLightningForMetaboostPost`. On denial, call `showBoostLoginRequired` and return. Do not start the mint check, do not mark recipients failed, do not post MetaBoost, and do not call a wallet. The skip path is included.

`submitInFlightRef` is a boolean ref. After the login and agreement checks allow, set it true before any await, including the mint check. If it is already true, return. Clear it in a `finally` on `submitBoost`. `disabled` on the button is not the guard. Do not call `payInvoice` except inside `sendManualBoost`.

Agreement, only after the login gate allows, and only when `boostPaymentScope` is not `app_only`. Read `config.public.legal.valueForValueAgreement.version`. Call `isValueForValueAgreementAllowed` from `@podverse/helpers` with `loggedInAccount?.account_settings ?? null` and that version. Do not call `isValueForValueAgreementPromptRequired` or `isValueForValueAgreementRestateRequired`.

- Version `''`: return without paying and without the agreement UI. An empty version is not a No.
- Version non-empty and the helper false: call `onValueForValueAgreementRequired` and return. Do not pay.
- Helper true: continue.

`BoostFormBase` holds `agreementVisible`. The callback sets it true. When it is true, render `ValueForValueAgreementGate` from `apps/web/src/components/Legal/ValueForValueAgreementGate.tsx` with `onDecided` setting it false, in place of the fields, the recipient list, and the action row. Leave the amount, name, and message state mounted in the parent. Do not edit the gate or `AgreementScreen`. The gate's main element sits inside the boost dialog; do not build a second agreement layout. `onDecided` does not pay. The listener taps Submit again. Keep the modal open.

In `postStandardMessage`'s catch, when `getErrorResponseBodyCode(error)` is `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE`, call `onValueForValueAgreementRequired` and return true. Do not open the generic MetaBoost failure modal for that code.

Submit's `disabled`:

- `isSubmitting` always disables it.
- When `boostPaymentScope` is not `app_only` and `evaluateFeature('boost').allowed` is false, `disabled` is only `isSubmitting`. A signed-out Submit stays pressable at a zero amount.
- Otherwise disable it when the total is zero or less.
- Also disable it when the selected method's `canPay` is false and `config.public.localBoostSkipPayment` is false, unless the agreement can still be opened (creator scope, version non-empty, helper false). That tap is how the agreement appears.

`canPay` does not include the skip switch. The button ORs `config.public.localBoostSkipPayment`.

When the skip switch is true, show `value.payment_methods.skip_label` in a paragraph, `data-testid="boost-skip-payment"`, above the actions. The flag is already false in production. Keep `shouldSkipLightningForMetaboostPost` as it is.

Pay path, after the skip branch, replaces `ensureWeblnEnabled` and `createWeblnBoostPaymentProvider`. Delete the block that marks every recipient failed with `WebLN wallet not available.` Re-read `getState` and `boostPaymentMethodDisplay`. If `canPay` is false, return. Then:

- `'webln'`: `weblnPaymentMethodAdapter.getPaymentProvider()`
- `'nwc'`: `getWebsiteNwcController().getPaymentProvider()`

The switch has no default arm. If the provider is null, return. Do not mark recipients failed for a missing wallet. Pass the provider to `sendManualBoost`. Recipient failures still use `applyRecipientFailure` and `error.message`, including the English invoice sentences from plan 20. Do not add catalog keys for those sentences.

The amount fields and `BoostRecipientInfo` stay on the form before Submit. That is the visible total.

## Keysend warning

When `lightningKeysendWarningApplies` is true, show `value.payment_methods.keysend_warning` in a paragraph with `role="status"` and `data-testid="boost-keysend-warning"`, above the actions, while the inputs are showing. Pass the selected method's state, or `BOOST_PAYMENT_STATE_CHECKING` when no chip is selected. Recipient types are the tab's `recipientTypes` for a creator boost, and `[appRecipientRecipientType]` for donate when that type is non-null. Submit stays enabled. Do not name NWC or WebLN in a new string.

## Catalog keys for area L

Consumer originals, all four locales. This plan does not edit catalog JSON. English labels and buttons are title case. Sentences stay sentence case. Do not copy English title case into es, fr, or el-GR.

Use these. Do not add a second Connected string, and do not reuse `v4v.alby.*`:

| Key | English |
| --- | --- |
| `value.payment_methods.webln.label` | WebLN |
| `value.payment_methods.nwc.label` | NWC |
| `value.payment_methods.status.connected` | Connected |
| `value.payment_methods.status.not_connected` | Not Connected |
| `value.payment_methods.status.reconnect` | Reconnect |
| `value.payment_methods.status.checking` | Checking the wallet. |
| `value.payment_methods.action.set_up` | Set Up |
| `value.payment_methods.action.reconnect` | Reconnect |
| `value.payment_methods.keysend_warning` | This wallet cannot pay node addresses. Lightning Address recipients can still be paid. |
| `value.payment_methods.default_error` | Could not save the default wallet. Try again. |

New keys:

| Key | English |
| --- | --- |
| `value.payment_methods.methods_label` | Payment Method |
| `value.payment_methods.rail_not_available` | Sending on this payment type is not available yet. |
| `value.payment_methods.skip_label` | Lightning payment is skipped on this build. |
| `value.payment_methods.draft_error` | Could not reopen the boost. Open it again from the show. |

Agreement prose stays in area D's Markdown. Login copy stays `authentication.login_required`.

## Playwright

`boost-payment-methods.spec.ts`, suite title `Boost payment methods`. Use the seeded boost channel from `boost-signed-out-form.spec.ts`. Follow **e2e-readability**. After each navigation, assert the URL and one element on that page. Pass the asserted element to `capturePageLoad` or `actionAndCapture`.

- When a signed-out visitor opens a channel boost, the dialog shows chips named WebLN and NWC, a status of Checking the wallet. or Not Connected, and Set Up. Click Set Up. The URL is `/settings/value-for-value?from=boost`. The boost dialog is gone. Do not assert the wallet list.
- When a signed-in listener opens the same boost, the same two chips are visible, and `Log in to use this feature.` is absent. Do not click Submit.

`boost-signed-out-form.spec.ts`: keep the amount enabled, the name and message disabled and empty, Submit enabled, and the login sentence absent before Submit. Change the test and step titles so they do not say the visitor can pay. Click Submit. Expect `Log in to use this feature.` Do not expect membership wording, and do not expect a MetaBoost request.

`boost-eligibility.spec.ts`: rename the signed-out step that says the visitor can pay. Leave its assertions. The login sentence stays absent until Submit, and that spec does not click Submit.

## Out of scope

Mobile boost sheet, catalog JSON, the settings page, WebLN's adapter, the NWC controller's body, secret storage, `accessTier.ts`, the agreement helper, `AgreementScreen`, and `payments.ts`. Do not add a Content-Security-Policy. The invoice check stays inside `sendLnaddressPayment`. A later rail does not get a branch in `sendManualBoost`. The public message stays on this form.

## First review

R56 and R96. The message field and the MetaBoost post stay. The message is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service. Do not hide it. Do not unset the phone feature switch because of it. Store wording for the same decision is plan 130.
