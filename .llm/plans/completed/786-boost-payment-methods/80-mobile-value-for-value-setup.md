**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 80 — Mobile Value for Value setup

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan links to the NWC connect screen. It does not implement NWC, so it does not cite #770.

## Rows

R3, R11, R16, R18, R23, R31, R33, R57, R63, R73, R76, R79, R90

R18: this prompt stays Cursor Grok 4.7 · high.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`, `evaluateFeatureAccess`, or membership gate copy.

R33: this plan does not change when #787 lands. It does not import the sign-in gate. Opening this screen and connecting a wallet are not a login wall. Area C gates send, not this screen.

R57: this screen never offers a gift to Podverse. No donate row, no `/donate` link, no `app_only` recipient, no membership or badge grant.

R63: free-software Android leaves `EXPO_PUBLIC_MOBILE_V4V_ENABLED` unset. Do not edit `apps/mobile/fdroid/build.env.example`, `apps/mobile/fdroid/DRIFT.md`, or `apps/mobile/.env`. Do not add a native module.

R90: `getMobileConfig().isV4vEnabled` stays the only switch. The More row stays inside that condition. Do not add a second flag.

## Runs after

10, 41, 44, 51, 55, 56

Plan 10 is the method list, `boostPaymentMethodDisplay`, and the preference parse and serialize helpers. Plan 41 is `getValueForValueAgreementChoice`. Plan 44 is `ValueForValueAgreementBody` and `recordValueForValueAgreementChoice`. Plan 51 registers `boost.payment_method_by_rail` and clears it at session end. Plan 55 is `MoreNwcConnect`, `nwc/callback`, and the phone NWC controller. Plan 56 edits `navigation/index.tsx` for the Alby import path. This plan's navigation edit comes after that one.

## Files

- `apps/mobile/src/screens/v4v/ValueProvidersScreen.tsx`
- `apps/mobile/src/v4v/valueForValueSetupView.ts`
- `apps/mobile/src/v4v/valueForValueSetupView.test.ts`
- `apps/mobile/src/v4v/boostPaymentMethodPreference.ts`
- `apps/mobile/src/v4v/boostPaymentMethodPreference.test.ts`
- `apps/mobile/src/v4v/boostSetupReturn.ts`
- `apps/mobile/src/v4v/boostSetupReturn.test.ts`
- `apps/mobile/src/v4v/nwc/nwcController.ts`
- `apps/mobile/src/navigation/index.tsx`
- `apps/mobile/e2e/v4v-providers.yaml`

`navigation/index.tsx` is large. Grep `MoreValueProviders`, `navigateToAlbyProvider`, and `MoreNwcConnect`. Read those windows. Do not load the whole file.

In `nwcController.ts`, add one export only. Do not change connect, disconnect, storage, or the callback.

Do not edit `apps/mobile/src/v4v/alby/**`, `valueProviders.ts`, `AlbyProviderScreen.tsx`, `DRIFT.md`, boost sheet files, catalog JSON, `prefsStore.ts`, `TermsAcceptanceProvider.tsx`, or `HOW-TO-RUN.md`. Plan 56 already edits that how-to sentence. Do not delete the Alby stub. Area K deletes it after it stops importing the stub.

## Tests

Unit tests, no device:

- `valueForValueSetupView.test.ts` covers every row of the view table below.
- `boostPaymentMethodPreference.test.ts` covers read and write with an injected store. No AsyncStorage.
- `boostSetupReturn.test.ts` covers a registered handler and the go-back fallback.

Maestro: update `apps/mobile/e2e/v4v-providers.yaml`. One existing flow. Do not add a second flow file. Do not edit `v4v-nwc-connect.yaml`. No API integration test. No Playwright spec. No operator command in this plan.

The flow stays signed out, so it does not open the agreement. After `runFlow: shared/launch-and-connect.yaml`:

- Tap `tab-more`, assert `more-screen`.
- `scrollUntilVisible` on `more-nav-value-providers`, direction DOWN, timeout `${TIMEOUT_FAST}`.
- Tap `more-nav-value-providers`.
- Assert `value-providers-screen`.
- `extendedWaitUntil` visible id `value-for-value-set-up-nwc`, timeout `${TIMEOUT_FAST}`. Do not assert the checking sentence as the finished state.
- Assert `value-for-value-method-nwc`.
- `assertNotVisible` id `value-provider-row-alby`.
- `takeScreenshot: v4v-providers`.
- Tap `value-for-value-set-up-nwc`.
- `extendedWaitUntil` visible id `nwc-connect-screen`, timeout `${TIMEOUT_FAST}`.
- Assert `nwc-connect-hub` and `nwc-connect-wallet`.
- Do not tap Connect a Wallet, Alby Hub, or the paste button.
- `assertNotVisible` id `value-provider-alby-screen`.

Replace the file's opening comment with: More, then Value for Value, then Set Up opens the NWC screen, signed out. Do not tap Connect a Wallet, Alby Hub, or the paste button.

## Release scratchpad

```
## Value for Value setup on the phone
- Surfaces: mobile
- Change: More → Value for Value lists Nostr Wallet Connect and shows whether it is connected. Set Up and Reconnect open the connect screen, where Alby Hub is a shortcut and disconnect lives. A signed-in listener who has not accepted the current agreement sees that agreement before the wallet list. The boost form can open this screen and return with the amount and message kept. Builds that leave the Value for Value switch unset, including free-software Android, keep the More row hidden. The phone does not offer a donation to Podverse.
- Who notices: listeners on phone builds where Value for Value is shown
- Operator steps: none
```

## What this screen is

`ValueProvidersScreen` is More → Value for Value. The stack title stays `t('media_player.value_for_value')`. Do not pass `heading` to `MobileScreenContainer`. Do not add a second header. Do not add drag-to-dismiss. The container `testID` stays `value-providers-screen` on every view.

Stop importing `../../v4v/alby` and `../../v4v/valueProviders`. Do not render `MenuListScreen`. Do not keep the connected and available sections.

The More row in `MoreRootScreen` stays as it is: `testID` `more-nav-value-providers`, title `t('media_player.value_for_value')`, `navigate(MORE_STACK_ROUTES.MoreValueProviders)` with no params, included only when `getMobileConfig().isV4vEnabled` is true. Do not add a row beside it.

## Agreement before the wallet list

Import `getValueForValueAgreementChoice` from `@podverse/helpers/valueForValueAgreement`. Import `type { DTOValueForValueAgreement }` from `@podverse/helpers`. Do not import the helpers barrel as a value. Do not call `isValueForValueAgreementPromptRequired` or `isValueForValueAgreementRestateRequired`. Do not open `TermsAcceptanceProvider` and do not set `presentedConsent`.

`useAuth()` supplies `status`, `account`, `accessToken`, `clearSession`, `refreshToken`, `setTokens`, and `setAccount`. `signedIn` is `status === 'authenticated'`. `accountReady` is `signedIn && account !== null`. A null account is still loading. Do not treat it as undecided.

Load `reqLegalValueForValueAgreement` through `requestWithMobileAuthRefresh` only when `accountReady` is true. While that request is in flight, `agreementLoad` is `loading`. A thrown error is `error`. A success is `ready`, and `version` is `data.version` when that is a string, otherwise `''`. When `signedIn` is false, do not request, and clear the payload. When `signedIn` is true and `account` is null, stay on `loading` and do not request.

Call `getValueForValueAgreementChoice(account.account_settings ?? null, version)` only when `accountReady` is true and `version !== ''`. Otherwise pass `choice: null`.

`valueForValueSetupView` in `apps/mobile/src/v4v/valueForValueSetupView.ts`:

```ts
export type ValueForValueSetupView =
  | 'build_unavailable'
  | 'loading'
  | 'load_error'
  | 'agreement'
  | 'wallets';

export function valueForValueSetupView(input: {
  v4vEnabled: boolean;
  signedIn: boolean;
  accountReady: boolean;
  agreementLoad: 'idle' | 'loading' | 'ready' | 'error';
  version: string;
  choice: 'allowed' | 'opted_out' | 'stale_acceptance' | 'undecided' | null;
  reviewing: boolean;
}): ValueForValueSetupView;
```

In this order:

| Condition | View |
| --- | --- |
| `v4vEnabled` is false | `build_unavailable` |
| not signed in | `wallets` |
| not `accountReady`, or load is `idle` or `loading` | `loading` |
| load is `error` | `load_error` |
| `version === ''` | `wallets` |
| `reviewing`, or choice is `undecided`, `stale_acceptance`, or null | `agreement` |
| choice is `allowed` or `opted_out` | `wallets` |

`reviewing` starts false. An empty version does not open the agreement, even when `reviewing` is true and even when the stored answer is a Yes. A signed-out listener sees the wallet list with no agreement sentence and no request.

Views:

- `build_unavailable`: the container and one sentence, `value.nwc.build_unavailable`, `testID` `value-for-value-unavailable`. No methods, no buttons, no agreement.
- `loading`: the container and `LoadingSection`.
- `load_error`: `RetryableError` with `errorKey` `errors.generic`, `onRetry` runs the GET again, `testID` `value-for-value-agreement-error`.
- `agreement`: `ValueForValueAgreementBody` inside a view with `testID` `value-for-value-agreement`. Pass the loaded payload, `isLoading` false, the save `errorKey`, `onRetry` as the GET again, and `onDecision`. Test IDs: `value-for-value-agreement-yes`, `value-for-value-agreement-no`, `value-for-value-agreement-full-agreement`. The stack title is the heading. Do not add another title. Hide the wallet list.
- `wallets`: the list below.

`onDecision` uses a ref. A second tap while one request is in flight returns immediately. Do not rely on `disabled` alone. Yes returns without sending when the payload is null. No sends. Call `recordValueForValueAgreementChoice` from `apps/mobile/src/auth/syncAccountPrefs.ts` with `{ accepted, auth: { accessToken, clearSession, refreshToken, setTokens }, setAccount }`, the same fields as `syncAllowListenStatsToAccountSettings`. If that export names the fields differently, use its names. Do not add a second PATCH helper. The function does not catch. The screen catches, sets `errorKey` to `errors.generic`, and leaves the agreement up. On success, `setReviewing(false)`. The next render reads the updated account: Yes shows the wallet list with the accepted sentence, No shows the wallet list with the declined sentence.

On the wallet list, under the optional Back to Boost button and above the rails:

| Choice | What shows |
| --- | --- |
| signed out, or `version === ''` | Nothing about the agreement. |
| `allowed` | `value.payment_methods.agreement.accepted`. No review button. |
| `opted_out` | `value.payment_methods.agreement.declined` and a button `value.payment_methods.agreement.review`. |

The sentence `testID` is `value-for-value-agreement-status`. The review button `testID` is `value-for-value-agreement-review`. Review sets `reviewing` true. There is no control that changes an `allowed` answer to No.

## Wallet list

`useTranslation()` is the root translator. Pass full catalog keys, including `method.labelKey` and `boostRailLabelKey(rail)` from `@podverse/v4v-helpers`.

Rails are the unique `rail` values of `BOOST_PAYMENT_METHODS` whose `surfaces` include `'mobile'`, in registry order. For each rail, render a `Text` with `accessibilityRole="header"` from `boostRailLabelKey(rail)`, `testID` `value-for-value-rail-${rail}`, then `boostPaymentMethodsForRail(rail, 'mobile')`. Today that is Lightning, then NWC. Do not hardcode a second rail. Do not render WebLN, PayPal, Patreon, or Buy Me a Coffee.

Each method is a `SectionCard` with `testID` `value-for-value-method-${method.key}` and `heading` `t(method.labelKey)`. `MobileScreenContainer` already scrolls. Do not nest another `ScrollView`.

`switch (method.key)` handles `'nwc'`. The `'webln'` arm returns null. There is no default arm, so a new key fails the build. Do not import a WebLN module.

### NWC state

Plan 55 builds one controller in `apps/mobile/src/v4v/nwc/nwcController.ts`. Export that same instance as `nwcPaymentMethodAdapter`. Do not construct a second controller. Keep `disconnectNwc` and `resumeNwcApproval`.

```ts
useSyncExternalStore(
  nwcPaymentMethodAdapter.subscribe,
  nwcPaymentMethodAdapter.getState
)
```

Two arguments, the same shape as the Alby screen's store hook. `boostPaymentMethodDisplay(state)` picks the row. Do not call `connect`, `connectWithUri`, `openAlbyHub`, or `disconnect` on this screen. Do not read a connection string.

| `tone` | What shows |
| --- | --- |
| `pending` | The sentence `value.payment_methods.status.checking`. The card sets `accessibilityState={{ busy: true }}`. No Set Up, Reconnect, or open button. |
| `connected` | A dot and the sentence `value.payment_methods.status.connected`, then the open button. |
| `reconnect` | The sentence `value.payment_methods.status.reconnect`, then the Reconnect button. |
| `not_connected` | The sentence `value.payment_methods.status.not_connected`, then the Set Up button. |
| `unavailable` | The sentence `value.payment_methods.status.unavailable`. No navigation button. |

The status `Text` has `testID` `value-for-value-status-${method.key}` and `accessibilityLiveRegion="polite"`. The connected dot is an 8 by 8 view, `borderRadius` 4, `backgroundColor` `themeStyles.buttonSuccess.backgroundColor`. The connected sentence uses that same color. The dot is `accessible={false}`. The reconnect sentence uses `tokens.text.danger`. Other sentences use the primary text color. Styles come from `useThemedStyles` with a module-scope factory.

Set Up uses `value.payment_methods.action.set_up` and `testID` `value-for-value-set-up-nwc`. Reconnect uses `value.payment_methods.action.reconnect` and `testID` `value-for-value-reconnect-nwc`. The connected open button uses `value.nwc.title` and `testID` `value-for-value-open-nwc`. All three call `navigation.navigate(MORE_STACK_ROUTES.MoreNwcConnect)`. Put each one in `FormActions` as a single action, `variant` `secondary`. Disconnect, paste, and Alby Hub stay on `NwcConnectScreen`. Alby Hub is not a method row.

Error sentences stay on the connect screen. Do not copy `value.nwc.revoked` or the other failure sentences onto this list.

### Remembered default

`apps/mobile/src/v4v/boostPaymentMethodPreference.ts`:

```ts
export type BoostPaymentMethodPreferenceStore = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
};

export function boostPaymentMethodPreferencesFromRaw(
  raw: string | null
): BoostPaymentMethodPreferences;

export async function readBoostPaymentMethodPreferences(
  store?: BoostPaymentMethodPreferenceStore
): Promise<BoostPaymentMethodPreferences>;

export async function writePreferredBoostPaymentMethod(
  rail: string,
  methodKey: string,
  store?: BoostPaymentMethodPreferenceStore
): Promise<{ prefs: BoostPaymentMethodPreferences; saved: boolean }>;
```

The default store calls `getPref('boost.payment_method_by_rail')` and `setPref('boost.payment_method_by_rail', value)`. Plan 51 adds that key. Do not edit `prefsStore.ts`. `boostPaymentMethodPreferencesFromRaw` is `parseBoostPaymentMethodPreferences`. Write reads, calls `withPreferredBoostPaymentMethod`, then `serializeBoostPaymentMethodPreferences`, then `write`. Return `{ prefs: <parsed back from the string just written>, saved: true }`. When `read` or `write` throws, return `{}` or `{ prefs: <the previous parse, or {} when the read threw>, saved: false }` and do not throw. Do not log the thrown value.

The screen keeps prefs in `useState<BoostPaymentMethodPreferences>({})`. A `useEffect` on mount calls `readBoostPaymentMethodPreferences()` and `setPrefs`. Do not read storage during render. `preferredBoostPaymentMethodKey(prefs, rail)` is the default for that rail.

Each method card shows one of these, never both, including while the tone is `pending`:

- When the preferred key equals `method.key`, the text `value.payment_methods.action.default`, `testID` `value-for-value-default-${method.key}`. No button.
- Otherwise a `FormActions` button `value.payment_methods.action.set_default`, `testID` `value-for-value-set-default-${method.key}`.

The press calls `writePreferredBoostPaymentMethod(rail, method.key)`. On `saved: true`, `setPrefs(result.prefs)`. On `saved: false`, show `value.payment_methods.default_error` in a `Text` with `testID` `value-for-value-default-error` and `accessibilityLiveRegion="polite"`. Clear that sentence at the start of the next press. A ref returns immediately on a second press. Do not rely on `disabled` alone. Set as Default is allowed when the method is not connected. Do not write a default on load.

### Back to the boost form

`MoreValueProviders` params become `{ from?: 'boost' } | undefined`. No other field. The linking path stays `more/value-providers`. Do not read `from` from the URL. A value other than `'boost'` shows no return button.

`apps/mobile/src/v4v/boostSetupReturn.ts`:

```ts
export function setBoostSetupReturn(next: (() => void) | null): void;
export function runBoostSetupReturn(goBack: () => void): void;
```

`setBoostSetupReturn` stores one handler. `runBoostSetupReturn` calls that handler once and then clears it. When no handler is stored, it calls `goBack`. The screen's unmount calls `setBoostSetupReturn(null)`.

When `route.params?.from === 'boost'`, the first control on every view, including agreement, loading, and the wallet list, is a `FormActions` button `value.payment_methods.back_to_boost`, `testID` `value-for-value-back-to-boost`. Its press calls `runBoostSetupReturn(() => { navigation.goBack(); })`. It does not record an agreement answer. It does not read an amount, a message, a sender name, or a wallet secret. Those fields are not route params.

Add `navigateToValueForValueSetup` beside `navigateToAlbyProvider`. Grep that function and read that window. Do not change `navigateToAlbyProvider`.

```ts
export function navigateToValueForValueSetup(): void {
  if (!rootNavigationRef.isReady()) {
    return;
  }
  rootNavigationRef.navigate(ROOT_STACK_ROUTES.MainTabs, {
    screen: 'More',
    params: {
      initial: false,
      screen: MORE_STACK_ROUTES.MoreValueProviders,
      params: { from: 'boost' },
    },
  });
}
```

Leave `MoreNwcConnect` (`more/value-providers/nwc`), its screen, and the `nwc/callback` consume as plan 55 wrote them. Leave `MoreValueProviderAlby` in place.

## Catalog keys for area L

This screen adds no catalog key. Area L writes the JSON. This plan does not edit catalog files. Do not change the English. Do not reuse `v4v.alby.*` or `v4v.status_connected`.

| Key | English |
| --- | --- |
| `media_player.value_for_value` | Value for Value |
| `value.types.lightning.label` | already in the catalog; use `boostRailLabelKey` |
| `value.payment_methods.nwc.label` | NWC |
| `value.payment_methods.status.connected` | Connected |
| `value.payment_methods.status.not_connected` | Not Connected |
| `value.payment_methods.status.reconnect` | Reconnect |
| `value.payment_methods.status.checking` | Checking the wallet. |
| `value.payment_methods.status.unavailable` | This payment method is not available here. |
| `value.payment_methods.action.set_up` | Set Up |
| `value.payment_methods.action.reconnect` | Reconnect |
| `value.payment_methods.action.set_default` | Set as Default |
| `value.payment_methods.action.default` | Default |
| `value.payment_methods.back_to_boost` | Back to Boost |
| `value.payment_methods.default_error` | Could not save the default wallet. Try again. |
| `value.payment_methods.agreement.accepted` | You accepted the current Value for Value agreement. |
| `value.payment_methods.agreement.declined` | You have not accepted the current Value for Value agreement. |
| `value.payment_methods.agreement.review` | Review Agreement |
| `value.nwc.title` | Lightning Wallet |
| `value.nwc.build_unavailable` | Value for Value is not available on this build. |
| `errors.generic` | already in the catalog |

Do not add a second Connected string. Agreement prose stays in area D's Markdown. Login copy stays `authentication.login_required`.

## Preference and return tests

`boostPaymentMethodPreference.test.ts` passes its own `read` and `write`.

- `boostPaymentMethodPreferencesFromRaw(null)`, `'[]'`, `'nope'`, and `'{"__proto__":"x"}'` each return `{}`.
- `writePreferredBoostPaymentMethod('lightning', 'nwc', store)` returns `saved: true` and prefs `{ lightning: 'nwc' }`. The stored string parses to the same prefs.
- A second write `('lightning', 'webln')` replaces `lightning`.
- When `write` throws, the result is `saved: false`, the previous prefs, and it does not throw.
- When `read` throws, `readBoostPaymentMethodPreferences` returns `{}`.

`boostSetupReturn.test.ts`:

- With a handler, `runBoostSetupReturn` calls the handler once and does not call `goBack`. A second run calls `goBack`.
- With no handler, `runBoostSetupReturn` calls `goBack`.

`valueForValueSetupView.test.ts` asserts one expectation per row of the view table, plus: signed out with `reviewing` true and load `error` is `wallets`; `version === ''` with choice `stale_acceptance` and `reviewing` true is `wallets`; `v4vEnabled` false while signed in is `build_unavailable`; `allowed` with `reviewing` true is `agreement`; `opted_out` with `reviewing` false is `wallets`.

## Out of scope

Payment, the boost sheet, chip rows, catalog JSON, the NWC controller's connect behavior, secret storage, the sign-in gate, the agreement endpoint, and the website settings page. Do not call `getPaymentProvider`. Do not add a camera. Do not set the free-software flag.
