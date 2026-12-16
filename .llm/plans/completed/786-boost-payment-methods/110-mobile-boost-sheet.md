**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 110 — Mobile boost sheet

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan calls the NWC adapter. It does not store the secret or map the payment, so it does not cite #770.

## Rows

R7, R8, R9, R10, R11, R12, R13, R16, R17, R18, R22, R23, R28, R31, R33, R50, R51, R56, R57, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93, R96

R16: the phone sheet uses the same rail tabs, the same pick rule, the same three status labels, and the same Set up / Reconnect actions as the website form. WebLN is the exception (R17).

R17: no WebLN chip, no WebLN import, no WebLN module.

R18: this prompt stays Cursor Grok 4.7 · high.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`, `evaluateFeatureAccess`, or membership gate copy.

R33: this plan does not change when #787 lands. It calls `evaluateFeature('boost')` and `isTierKnown` by those names.

R56 and R96: the optional public message stays. It is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service. Do not hide the field. Do not leave `EXPO_PUBLIC_MOBILE_V4V_ENABLED` unset because of this message. Do not remove the MetaBoost post.

R57: this sheet never offers a gift to Podverse. No donate row, no `/donate` link, no `app_only` recipient, no membership or badge grant. There is no `boostPaymentScope` on this sheet. Do not add the website donate exception. Login and the agreement always apply here.

## Runs after

10, 20, 30, 41, 42, 44, 51, 80, 90

Plan 10 is `buildBoostRailTabs`, `buildBoostPaymentMethodRow`, `boostPaymentMethodDisplay`, and `lightningKeysendWarningApplies`. Plan 20's invoice refusals are already English `error.message` values; this sheet already shows those through `provider_message`. Plan 30 is the login dialog on `submit`. Plan 41 is `isValueForValueAgreementAllowed`. Plan 42 is `reqLegalValueForValueAgreement`. Plan 44 is `ValueForValueAgreementBody` and `recordValueForValueAgreementChoice`. Plan 51 registers `boost.payment_method_by_rail`. Plan 80 is `nwcPaymentMethodAdapter`, `readBoostPaymentMethodPreferences`, `writePreferredBoostPaymentMethod`, `setBoostSetupReturn`, and `navigateToValueForValueSetup`. Plan 90 is `getPaymentProvider()` on that adapter. Do not construct a second controller. If `nwcPaymentMethodAdapter` is missing, stop.

## Files

- `apps/mobile/src/components/boost/BoostSheet.tsx`
- `apps/mobile/src/components/boost/boostFormModel.ts`
- `apps/mobile/src/components/boost/boostFormModel.test.ts`
- `apps/mobile/src/components/boost/useBoostSheetSend.ts`
- `apps/mobile/src/components/boost/useBoostSheet.tsx`
- `apps/mobile/e2e/boost-send.yaml`

`useBoostSheet.tsx` is the only place that can reopen the sheet. The return handler calls `setTarget` there. Do not edit `navigation/index.tsx`. Grep `navigateToValueForValueSetup` and import it from `../../navigation`. Do not read that file.

Do not edit `ValueProvidersScreen.tsx`, `apps/mobile/src/v4v/nwc/**`, `apps/mobile/src/v4v/alby/**`, `albyBoostPaymentProvider.ts`, `mobileBoostFailureCopy.ts`, `accessTier.ts`, the agreement helper, `payments.ts`, catalog JSON, website files, or `prefsStore.ts`. Do not delete the Alby stub. `AlbyProviderScreen` and the navigation callback still import it after plan 56.

## Tests

Unit tests in `boostFormModel.test.ts`. No device. No API integration test. No Playwright spec.

Maestro: update `apps/mobile/e2e/boost-send.yaml` only. Do not add a second flow file. Do not edit `boost-entry.yaml`, `podcast-episode.yaml`, or `v4v-providers.yaml`. No operator command in this plan.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Do not edit `release-notes/scratchpad/README.md`. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Mobile boost sheet

- Surfaces: mobile
- Change: The boost sheet lists the payment methods for the selected rail and shows whether the selected one is connected. Set Up and Reconnect open More, then Value for Value, and return with the amount, name, and message kept. A signed-out Submit asks the listener to log in. A signed-in listener who has not accepted the current agreement answers it on the sheet before a payment. The phone has no WebLN method and does not offer a donation to Podverse. A non-production build that skips payment says so on the sheet.
- Who notices: a listener who opens the boost sheet on a phone build where Value for Value is shown
- Operator steps: none
```

Area C already has the login sentence. Do not write a second entry for it.

## What this sheet is

`BoostSheet` stays a creator boost over the current podcast, episode, album, track, or clip. `openBoost` in `useBoostSheet` stays a plain opener. Do not call `evaluateFeature` there. `BoostHeaderAction` stays a plain press wrapper.

Lightning is the only rail that can pay. Other rails stay on the sheet and answer when Submit is pressed (R74). The amount, the recipient table, and the name and message fields stay where they are. The total is the recipient table, and it stays visible before Submit (R50).

## Rail tabs

Replace `buildBoostValueTabs` with `buildBoostRailTabs` from `@podverse/v4v-helpers`. Pass `target.channel.channel_values ?? []` and `target.item?.item_values ?? []`. The selected tab is `resolveBoostRailTab`. Labels and the denomination come from `boostRailLabelKey` and `boostRailDenominationKey`. Recipients and recipient types for a non-lightning tab come from `boostRailTabRecipients` and `boostRailTabRecipientTypes`. Lightning amounts stay on `manualLightningRowsForTarget`.

Delete `boostValueKey`, `boostValueLabelKey`, `boostValueDenominationKey`, `buildBoostValueTabs`, `boostRecipientsForTab`, `recipientTypesForTab`, and `shouldShowBoostMessageFields` from `boostFormModel.ts`. Nothing else imports them. The name and message fields still use `showBoostNameAndMessageFields` from `@podverse/v4v-helpers`.

The rail control stays the wrapping `Pressable` row already in `BoostSheet`. Render it only when `tabs.length > 1`. Keep `testID` `boost-sheet-value-${key}`, `accessibilityRole="button"`, and `accessibilityState.selected`. Do not replace that row with `SectionChipRow` or `OptionChipGroup`. Those tabs are the rail switch the sheet already has. Reset the selected rail when `channelId` or `itemId` changes, as today.

## Method chips

Under the rail tabs, and above the amount field, render the method row for the active rail on `'mobile'`.

`OptionChipGroup` is the method control. It is the wrapping choice used for a short mutually exclusive list, and every method stays on screen. `SectionChipRow` is the scrolling section navigator (Episodes, Clips, media type) and can park a method off screen. Do not use it here.

```tsx
<Text accessibilityRole="header">{t('value.payment_methods.methods_label')}</Text>
<OptionChipGroup
  onChange={onMethodChange}
  options={chips.map((chip) => ({
    label: t(chip.labelKey),
    testID: `boost-sheet-method-${chip.key}`,
    value: chip.key,
  }))}
  testID="boost-sheet-methods"
  value={selectedKey}
/>
```

`BoostPaymentMethodChip` has `key`, not `value`. Map it. Render that group only when `buildBoostPaymentMethodRow` returns a non-null `selectedKey`. One method is still one chip, so the listener sees NWC on Lightning (R7, R8, R9). `value.payment_methods.nwc.label` is the NWC chip. There is no `webln` option on this surface.

`stateOf` for the row:

- `key === 'nwc'` and `getMobileConfig().isV4vEnabled`: the state from `nwcPaymentMethodAdapter`.
- Anything else, including NWC while the flag is unset: `BOOST_PAYMENT_STATE_UNAVAILABLE_HERE`.

`unavailable_here` methods get no chip. A build with the flag unset, including free-software Android, has an empty Lightning row. Do not edit the flag, `DRIFT.md`, or `build.env.example`.

Subscribe with two arguments, the same shape plan 80 uses:

```ts
useSyncExternalStore(
  nwcPaymentMethodAdapter.subscribe,
  nwcPaymentMethodAdapter.getState
)
```

Import `nwcPaymentMethodAdapter` from `../../v4v/nwc/nwcController`. Do not call `connect`, `connectWithUri`, `openAlbyHub`, or `disconnect`. Do not read a connection string.

The remembered key is `preferredBoostPaymentMethodKey(prefs, rail)` after `readBoostPaymentMethodPreferences()`. Read it in an effect when the sheet opens. Do not read storage during render. A chip press calls `writePreferredBoostPaymentMethod(rail, methodKey)`. A ref returns immediately on a second press. On `saved: true`, store `result.prefs`. On `saved: false`, leave the previous prefs and show `value.payment_methods.default_error` in a `Text` with `testID` `boost-sheet-default-error` and `accessibilityLiveRegion="polite"`. Clear that sentence at the start of the next press. Do not write a preference on load. A remembered `webln` key is not an option here; the pick rule ignores it.

## Status line

Under the chips, `boostPaymentMethodDisplay(selected.state)` picks the line. The status `Text` has `testID` `boost-sheet-status-${methodKey}` and `accessibilityLiveRegion="polite"`.

| `tone` | What shows |
| --- | --- |
| `pending` | `value.payment_methods.status.checking`. The status container sets `accessibilityState={{ busy: true }}`. No Set Up and no Reconnect. |
| `connected` | An 8 by 8 dot, `borderRadius` 4, `backgroundColor` `themeStyles.buttonSuccess.backgroundColor`, then `value.payment_methods.status.connected` in that same color. The dot is `accessible={false}`. No setup button. The amount, name, message, and recipient table stay as they are today. |
| `reconnect` | `value.payment_methods.status.reconnect` in `tokens.text.danger`, then Reconnect. |
| `not_connected` | `value.payment_methods.status.not_connected`, then Set Up. `error` and `not_set_up` both land here. Do not add a fourth label. |
| `unavailable` | No chip, so this tone is not a row. Submit uses the placeholder dialog below. |

Do not add a second Connected string. Do not reuse `v4v.alby.*` or `v4v.status_connected`.

Set Up uses `value.payment_methods.action.set_up` and `testID` `boost-sheet-set-up`. Reconnect uses `value.payment_methods.action.reconnect` and `testID` `boost-sheet-reconnect`. One `Button`, `fullWidth`, `size="form"`, `variant="secondary"`, in the slot where the Alby connect button is now. Remove `boost-sheet-connect`, `boost-sheet-alby-error`, `connect`, `connectBusy`, and `connectFailed`. Neither button calls `evaluateFeature`. A signed-out listener can open setup.

Both presses use the same leave path. Do not call `connect()`.

## Set up returns to the same form

Order, inside the button press:

1. `holdBoostSetupDraft({ channelId, itemId, amount, message, senderName })` on the send hook.
2. `leaveForSetup()` from `useBoostSheet`.
3. `navigateToValueForValueSetup()`.

`leaveForSetup` stores one handler with `setBoostSetupReturn`, then `setTarget(null)`. The handler calls `setTarget` with the target that was open. It does not navigate. `rootNavigationRef` is not exported, and this plan does not edit `navigation/index.tsx`. The sheet is an `AppOverlay`, so it paints over Value for Value when the handler runs. Plan 80's Back to Boost calls that handler once and does not call `goBack`.

`boostSheetDraftAction` in `boostFormModel.ts`:

```ts
export type BoostSetupDraft = {
  amount: string;
  channelId: string;
  itemId: string;
  message: string;
  senderName: string;
};

export function boostSheetDraftAction(
  draft: BoostSetupDraft | null,
  channelId: string,
  itemId: string
): 'apply' | 'hold' | 'reset';
```

| Condition | Result |
| --- | --- |
| `draft` is non-null, `channelId !== ''`, and both ids match | `apply` |
| `draft` is non-null and `channelId === ''` | `hold` |
| anything else | `reset` |

The channel/item effect in `useBoostSheetSend` uses that result. `apply` writes the draft into amount, message, and sender name, sets the name-edited ref so `boost.sender_name` does not replace it, and drops the draft. `hold` returns without clearing the draft and without writing the default amount. `reset` is the reset that effect already does, and it drops any draft. A normal close does not call `holdBoostSetupDraft`, so the form still starts at amount `1` the next time that target opens.

## Placeholder for a rail with no method

When the row's `selectedKey` is null, do not render `OptionChipGroup` and do not render a disabled chip. Submit stays pressable. The press sets `notAvailableVisible`. The existing `ConfirmDialog` `testID` `boost-not-available` stays a single Close action. Change its body from `features.search.not_available_yet` to `value.payment_methods.rail_not_available`. That sentence is the reply to the press. Do not leave a caption under the tabs. Do not write a preference, do not navigate, and do not spin.

`features.search.not_available_yet` on the phone is the directory-add sentence. Do not keep it on this dialog.

## Submit

`boostSheetSubmitStop` in `boostFormModel.ts` is the order. `submit` maps each stop onto the UI below and does nothing else for that stop.

```ts
export type BoostSheetSubmitStop =
  | 'busy'
  | 'login'
  | 'agreement_wait'
  | 'agreement_required'
  | 'rail_unavailable'
  | 'offline'
  | 'wallet'
  | 'amount'
  | 'no_recipients';

export function boostSheetSubmitStop(input: {
  accountReady: boolean;
  agreementAllowed: boolean;
  agreementLoad: 'idle' | 'loading' | 'ready' | 'error';
  agreementVersion: string;
  amountParsed: boolean;
  busy: boolean;
  hasRecipients: boolean;
  loginDenied: boolean;
  offline: boolean;
  railCanPay: boolean;
  skipPayment: boolean;
  tierKnown: boolean;
  walletCanPay: boolean;
}): BoostSheetSubmitStop | null;
```

In this order. The first match wins. `null` means pay.

| Stop | When |
| --- | --- |
| `busy` | `busy` |
| `login` | `tierKnown` and `loginDenied` |
| `agreement_wait` | `accountReady`, and load is `idle` or `loading`, or `agreementVersion === ''` |
| `agreement_required` | `accountReady`, load is `ready`, version is non-empty, and `agreementAllowed` is false |
| `agreement_wait` | `accountReady` and load is `error` |
| `rail_unavailable` | `railCanPay` is false |
| `offline` | `offline` |
| `wallet` | `skipPayment` is false and `walletCanPay` is false |
| `amount` | `amountParsed` is false |
| `no_recipients` | `hasRecipients` is false |

`tierKnown` false does not return `login`. That listener has tokens and the account snapshot is still null. `submit` continues. Do not treat that window as signed out, and do not open the agreement from it.

`loginDenied` is `!evaluateFeature('boost').allowed`. Pass the literal `'boost'`. Read `.allowed` only. Do not switch on `reason`. Do not call `tryHandleMembershipGateError`, `openGate`, `useFeatureGate`, `useAccountGate`, or `GatedFeatureNotice`.

There is no `app_only` input. This sheet does not skip login or the agreement.

UI for each stop:

- `busy`: return. The `submitBusyRef` check stays the first line of `submit`, before the function call, so a second tap cannot pass it.
- `login`: set `loginRequiredVisible` and return. Do not set `notAvailableVisible`. Do not parse the amount. Do not read the wallet.
- `agreement_wait`: set the awaiting-version flag and return. Do not open the agreement body. An empty version is not a No.
- `agreement_required`: set the prompt flag and return. Do not pay.
- `rail_unavailable`: set `notAvailableVisible` and return.
- `offline`: the existing offline notice.
- `wallet`: return. The Set Up or Reconnect button is the path. Do not mark recipients failed.
- `amount`: set `amountInvalid`.
- `no_recipients`: set `notAvailableVisible`.

`walletCanPay` is `boostPaymentMethodDisplay(state).canPay`. `skipPayment` is the existing `skipsLightningPayment`. The skip switch is not inside `canPay`. The form ORs it here. `railCanPay` is `selectedKey !== null`.

### Login dialog

Add `loginRequiredVisible` and `dismissLoginRequired` on the object `useBoostSheetSend` already returns. The effect that clears `notAvailableVisible` and the notice when the channel or item changes also clears `loginRequiredVisible`.

`BoostSheet` renders a second `ConfirmDialog` beside `boost-not-available`, not inside the scroll view. Keep it mounted. `visible` drives it.

- `visible={send.loginRequiredVisible}`
- `title={t('instructions.login_required')}`
- `body={t('authentication.login_required')}`
- `confirmLabel={t('authentication.login')}`
- `cancelLabel={t('misc.close')}`
- `testID="boost-login-required"`
- `confirmTestID="boost-login-required-login"`
- `cancelTestID="boost-login-required-close"`
- Omit `confirmVariant`.
- `onCancel` calls `send.dismissLoginRequired`.
- `onConfirm` calls `send.dismissLoginRequired()` and then `onRequestLogin()` from `useAuthPrompt`. Leave the sheet open.

When `isTierKnown && !evaluateFeature('boost').allowed`, the Submit action's `disabled` is false, including a bad amount and a disconnected wallet. Otherwise keep today's expression with `albyPhase !== 'connected'` replaced by `!walletCanPay`. A rail with no method leaves Submit enabled. The `onPress` still calls `send.submit`. The button does not show the dialog itself.

`messageEditable` still requires `account !== null`. Do not put the login sentence beside the name or message fields.

On `useBoostSheetSend`, replace the sentence "A signed-out listener can pay." The replacement states that a signed-out listener does not pay, and that the name and message stay locked until the account snapshot is loaded. Keep the sentence that a signed-in payment carries the field values, including blanks. Do not mention a plan, a step, or an issue number in that comment.

### Agreement on the sheet

Import `isValueForValueAgreementAllowed`, `getValueForValueAgreementChoice`, and `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE` from `@podverse/helpers/valueForValueAgreement`. Import `type { DTOValueForValueAgreement }` from `@podverse/helpers`. Do not import the helpers barrel as a value. Do not call `isValueForValueAgreementPromptRequired` or `isValueForValueAgreementRestateRequired`. Do not open `TermsAcceptanceProvider` and do not set `presentedConsent`. A root modal over this card wedges Android.

`accountReady` is `status === 'authenticated' && account !== null`. Load `reqLegalValueForValueAgreement` through `requestWithMobileAuthRefresh` only when `accountReady` is true. A success stores `data.version` when that is a string, otherwise `''`. A thrown error is load `error`. When the listener is signed out, do not request, and clear the payload. When `status === 'authenticated'` and `account` is null, stay on `loading` and do not request.

Call `getValueForValueAgreementChoice(account.account_settings ?? null, version)` only when `accountReady` and `version !== ''`. `agreementAllowed` is `isValueForValueAgreementAllowed` with those same arguments. While the version is `''`, do not call it and do not treat the moment as a No.

`boostSheetAgreementPhase`:

```ts
export type BoostSheetAgreementPhase = 'hidden' | 'loading' | 'error' | 'prompt' | 'declined';

export function boostSheetAgreementPhase(input: {
  accountReady: boolean;
  awaiting: boolean;
  choice: 'allowed' | 'opted_out' | 'stale_acceptance' | 'undecided' | null;
  load: 'idle' | 'loading' | 'ready' | 'error';
  prompt: boolean;
  version: string;
}): BoostSheetAgreementPhase;
```

| Condition | Phase |
| --- | --- |
| not `accountReady` | `hidden` |
| `awaiting` and load is `idle` or `loading` | `loading` |
| `awaiting` and load is `error` | `error` |
| `prompt`, version non-empty | `prompt` |
| choice is `opted_out` and version is non-empty | `declined` |
| anything else | `hidden` |

The body is not on the sheet when it opens. Submit sets `awaiting` or `prompt`. The amount and message stay mounted in every phase.

- `loading`: `LoadingSection`, `testID` `boost-sheet-agreement-loading`, under the message fields.
- `error`: `RetryableError`, `errorKey` `errors.generic`, `onRetry` runs the GET again, `testID` `boost-sheet-agreement-error`.
- `prompt`: `ValueForValueAgreementBody` in a view with `testID` `boost-sheet-agreement`. Pass the loaded payload, `isLoading` false, the save `errorKey`, `onRetry` as the GET again, and `onDecision`. Test IDs: `boost-sheet-agreement-yes`, `boost-sheet-agreement-no`, `boost-sheet-agreement-full-agreement`. If that component's prop names differ, use the names it exports. Do not edit the component. Do not add a second title. The stack of fields above it stays.
- `declined`: `value.payment_methods.agreement.declined` and a button `value.payment_methods.agreement.review`. The sentence `testID` is `boost-sheet-agreement-status`. The button `testID` is `boost-sheet-agreement-review`. Review sets `prompt` true. It does not pay.

`onDecision` uses a ref. A second tap while one request is in flight returns immediately. Do not rely on `disabled` alone. Yes returns without sending when the payload is null. No sends. Call `recordValueForValueAgreementChoice` from `../../auth/syncAccountPrefs` with `{ accepted, auth: { accessToken, clearSession, refreshToken, setTokens }, setAccount }`. Add `setAccount` to the `useAuth()` fields this hook already reads. If that export names the fields differently, use its names. Do not add a second PATCH helper. The function does not catch. The sheet catches, sets `errorKey` to `errors.generic`, and leaves the body up. On success, set `prompt` false and `awaiting` false. Yes then allows the next Submit to pay. No shows the declined sentence.

A 403 whose code is `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE` means show the agreement again. Check `getErrorResponseBodyCode` and `getErrorCode` from `@podverse/helpers/error`. In the `rateLimitStatus` closure, remember that code on a ref and rethrow. `runMobileManualBoost` turns that throw into `rate_limit_check_failed`. When the ref is set, clear it, set `prompt` true, and do not show the rate-limit notice. When `postError` has that code, set `prompt` true and do not call `mobileBoostPostNotice`. Do not edit `runMobileManualBoost.ts`. Do not log the response body.

### Paying

After `boostSheetSubmitStop` returns null, the rest of `submit` stays: clear the notice and the recipient rows, set `submitBusyRef` and `submitBusy`, then `runMobileManualBoost`.

When `skipsLightningPayment` is true, do not call `getPaymentProvider`. Pass a provider whose `payInvoice` and `keysend` throw `new Error('The wallet could not complete this payment.')`. `runMobileManualBoost` returns before `sendManualBoost` on that path, so those methods are not called.

Otherwise `const provider = await nwcPaymentMethodAdapter.getPaymentProvider()`. A null result returns before any recipient is marked failed. The status line updates from the store. Do not call `payInvoice` or `keysend` in this file. Do not import `createAlbyBoostPaymentProvider`.

Remove the Alby imports, `BoostSheetAlbyPhase`, the Alby session state, `loadAlbyConnection`, and `getValueProviderConnection`. Keep `boost.sender_name`.

Invoice and wallet failures stay English `error.message` values. `failureExtra` already returns `provider_message` unchanged. Do not add catalog keys for `Lightning invoice could not be read.`, `Lightning invoice amount does not match the payment.`, `Lightning invoice has expired.`, `NWC keysend is not available.`, or the wallet sentences from plan 90. Do not edit `mobileBoostFailureCopy.ts`.

## Keysend warning

When `lightningKeysendWarningApplies({ state: selected.state, recipientTypes })` is true, show `value.payment_methods.keysend_warning` above the recipient table. `testID` `boost-sheet-keysend-warning`. `accessibilityLiveRegion="polite"`. Submit stays enabled. `recipientTypes` come from `boostRailTabRecipientTypes` for the active tab. The warning does not name NWC.

## Skip label

When `getMobileConfig().localBoostSkipPayment` is true, show `value.payment_methods.skip_label` in a `Text` with `testID` `boost-sheet-skip-payment`. The config helper is already false on a production build. Do not read `NODE_ENV` in the sheet. Do not add a switch the listener can flip. The skip path inside `submit` stays `shouldSkipLightningForMetaboostPost`.

## Catalog keys for area L

This plan does not edit catalog files. Do not change the English of a key that already exists. Do not reuse `v4v.alby.*`.

Area L adds these three in the consumer originals:

| Key | English |
| --- | --- |
| `value.payment_methods.methods_label` | Payment Method |
| `value.payment_methods.rail_not_available` | Sending with this payment type is not available yet. |
| `value.payment_methods.skip_label` | Payment is skipped on this build. |

This sheet also uses these existing keys. Do not add them again.

| Key | English |
| --- | --- |
| `value.payment_methods.nwc.label` | NWC |
| `value.payment_methods.status.connected` | Connected |
| `value.payment_methods.status.not_connected` | Not Connected |
| `value.payment_methods.status.reconnect` | Reconnect |
| `value.payment_methods.status.checking` | Checking the wallet. |
| `value.payment_methods.action.set_up` | Set Up |
| `value.payment_methods.action.reconnect` | Reconnect |
| `value.payment_methods.keysend_warning` | This wallet cannot pay node addresses. Lightning Address recipients can still be paid. |
| `value.payment_methods.default_error` | Could not save the default wallet. Try again. |
| `value.payment_methods.agreement.declined` | You have not accepted the current Value for Value agreement. |
| `value.payment_methods.agreement.review` | Review Agreement |
| `authentication.login_required` | Log in to use this feature. |
| `instructions.login_required` | Login Required |
| `authentication.login` | Login |
| `errors.generic` | already in the catalog |
| `misc.close` | already in the catalog |

Agreement prose stays in area D's Markdown. Login copy stays `authentication.login_required`.

## Unit tests

`boostFormModel.test.ts` covers the tables above. One expectation per row, plus:

- `boostSheetDraftAction`: a matching open target applies; a closed sheet holds; a different channel resets; a null draft resets.
- `boostSheetSubmitStop`: `busy` wins over login; login wins over a bad amount and a disconnected wallet; `tierKnown` false does not return `login`; version `''` is `agreement_wait`, not `agreement_required`; `opted_out` is `agreement_required`; `skipPayment` true does not return `wallet`; an empty method row is `rail_unavailable` before `offline`.
- `boostSheetAgreementPhase`: signed out with `prompt` true is `hidden`; version `''` with `prompt` true is `hidden`; `opted_out` without `prompt` is `declined`; `undecided` without `prompt` is `hidden`; `awaiting` and load `error` is `error`.

Do not render `BoostSheet` in the unit test.

## Maestro

`boost-send.yaml` stays one signed-out pass and one signed-in pass. Replace the opening comment with: Signed-out boost sheet locks the name and message and offers Set Up. Login does not send. Do not tap Set Up, Reconnect, or Submit.

After the sheet is visible, `extendedWaitUntil` on `boost-sheet-set-up` with timeout `${TIMEOUT_SLOW}`. Do not assert the checking sentence as the finished state. Then:

- Assert `boost-sheet-method-nwc`.
- `assertNotVisible` id `boost-sheet-method-webln`.
- `assertNotVisible` id `boost-sheet-connect`.
- The name and message stay `enabled: false`. The amount stays `enabled: true`.
- `assertNotVisible` id `boost-not-available`.
- `takeScreenshot: boost-sheet-signed-out`.

After the seeded login, open the sheet again and assert `boost-sheet-name`, `boost-sheet-amount`, and `boost-sheet-set-up`. Do not tap Submit. `takeScreenshot: boost-sheet-signed-in`. Close with `boost-sheet-close`.

The E2E app data has no NWC secret, so the row settles on Set Up. Do not tap Connect a Wallet.

## Out of scope

The NWC controller, secret storage, the connect screen, the Value for Value setup screen, the website boost form, catalog JSON, `payments.ts`, `sendManualBoost.ts`, and `runMobileManualBoost.ts`. Do not call `payInvoice` except inside `sendManualBoost`. No camera. No WebLN. No donation to Podverse. The public message stays.

## Decisions

- The method control is `OptionChipGroup`. The alternative was `SectionChipRow`. The rail tabs stay the `Pressable` row the sheet already renders.
- Set Up and Reconnect both open More, then Value for Value. Neither calls `connect()`. The alternative was to open the NWC screen directly, or to call `connect()` from the sheet.
- The agreement body appears after Submit, on this sheet. The alternative was the root consent modal, or showing the body as soon as the sheet opens.
- The Alby stub stays. The alternative was to delete `apps/mobile/src/v4v/alby/**` here. Plan 56 leaves `AlbyProviderScreen` and the navigation callback on that stub, so deleting it would not compile.
- R56 is settled in the first review (R96). The message fields stay. The message is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service. Do not hide it. Do not unset the feature switch for it. Plan 130 records the store wording.
