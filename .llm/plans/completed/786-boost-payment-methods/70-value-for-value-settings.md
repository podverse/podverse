**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 70 — Website Value for Value settings

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan mounts the NWC panel. It does not implement NWC, so it does not cite #770.

## Rows

R11, R16, R18, R23, R31, R33, R73, R76

R18: this prompt stays Cursor Grok 4.7 · high.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`, `evaluateFeatureAccess`, or membership gate copy.

R33: this plan does not change when #787 lands. It does not import the sign-in gate. Connecting on this page is not a login wall. Area C gates send, not connect.

## Runs after

10, 41, 45, 51, 55, 60

Plan 10 is the method list, the display mapping, and the preference helpers. Plan 41 is `getValueForValueAgreementChoice`. Plan 45 is `ValueForValueAgreementGate`. Plan 51 adds `podverse.boost.payment_method_by_rail` on `LOCAL_STORAGE` and clears it at session end. Plan 55 is `NwcConnectPanel`. Plan 60 is `weblnPaymentMethodAdapter`.

## Files

- `apps/web/src/constants/routes.ts`
- `apps/web/src/app/settings/value-for-value/page.tsx`
- `apps/web/src/app/settings/value-for-value/ValueForValueSettingsClient.tsx`
- `apps/web/src/utils/value/boostPaymentMethodPreference.ts`
- `apps/web/src/utils/value/boostPaymentMethodPreference.test.ts`
- `apps/web/src/components/Settings/Settings.tsx`
- `apps/web/src/lib/seo/routeSeoPolicy.ts`
- `apps/web/src/lib/seo/routeSeoPolicy.test.ts`
- `apps/web/e2e/settings-value-for-value.spec.ts`
- `makefiles/local/e2e-spec-order-web.txt`

Do not edit boost form files, `webln.ts`, `NwcConnectPanel.tsx`, `nwcController.ts`, `localStorage.ts`, catalogs, mobile files, `packages/helpers/src/lib/appRoutes.ts`, or `tools/web/seed-e2e.mjs`.

`makefiles/local/e2e-spec-order-web.txt` already has plan 45's line. Insert one line under it. Do not reorder that line.

## Tests

Unit tests in `apps/web/src/utils/value/boostPaymentMethodPreference.test.ts` (Vitest, the app's existing config). One Playwright spec, `apps/web/e2e/settings-value-for-value.spec.ts`. No API integration test. No Maestro flow. This plan does not run the spec.

Put the spec in `makefiles/local/e2e-spec-order-web.txt` immediately after `apps/web/e2e/value-for-value-agreement.spec.ts`.

Use `capturePageLoad` and `actionAndCapture` from `apps/web/e2e/helpers/stepScreenshots.ts`. Login through `POST http://localhost:4030/api/v2/auth/login` the way `taste-profile-consent.spec.ts` does, with `withCookieWriteIntent`. Use `E2E_TASTE_PROFILE_EMAIL` and `E2E_TASTE_PROFILE_PASSWORD` from `apps/web/e2e/helpers/legalConsent.ts`. Do not add a seed account. Do not click Yes or No on the agreement. That account's Value for Value columns stay undecided for plan 45.

Tests, one outcome each:

- Signed out, `goto('/settings')`: the link named `Value for Value` is visible. Click it. The URL pathname is `/settings/value-for-value`. The heading `Value for Value` is visible. `data-testid="nwc-connect-panel"` is visible. `data-testid="value-for-value-agreement"` is not visible. `capturePageLoad` records the page and scrolls to the NWC panel.
- Signed out, `goto('/settings')`, then `goto('/settings/value-for-value?from=boost')`: the button named `Back to Boost` is visible, `new URL(page.url()).searchParams.get('from')` is `boost`, and the URL has no `amount` and no `message`. Click that button. The URL pathname is `/settings`. `actionAndCapture` records the settings page.
- Signed out, open `/settings/value-for-value` with no query: `Back to Boost` is not visible. The WebLN section shows `Not Connected` and a button named `Set Up`. Click `Set Up`. The sentence `No browser wallet is available. Install one, then try again.` is visible. Do not click Connect a Wallet, Alby Hub, or the paste button inside the NWC panel.
- Signed out, on that same page shape in its own test: inside `data-testid="value-for-value-method-nwc"`, click `Set as Default`. That section then shows `Default` and does not show `Set as Default`. The WebLN section still shows `Set as Default`. `actionAndCapture` records the NWC section.
- Signed in as `E2E_TASTE_PROFILE_EMAIL`, `goto('/settings/value-for-value')`: the main named `Value for Value` is visible, `data-testid="nwc-connect-panel"` is not visible, and this test does not click. `GET http://localhost:4030/api/v2/auth/me` still has `value_for_value_accepted` not equal to `true`. `capturePageLoad` records the agreement main.

The WebLN probe is async. Wait for `Set Up` with `toBeVisible`. Do not assert `Checking the wallet.` as the finished state.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value settings on the website

- Surfaces: web
- Change: Settings links to a Value for Value page that lists WebLN and Nostr Wallet Connect, shows whether each is connected, and connects or disconnects them on this browser. A listener who has not answered the current agreement sees that agreement before the wallet list. The boost form's Set up control opens this page and can return to the form.
- Who notices: listeners who open Value for Value settings, or who set up a wallet from the boost form, on the website
- Operator steps: none
```

## Route

`ROUTES.VALUE_FOR_VALUE` is `/settings/value-for-value`, added in `apps/web/src/constants/routes.ts` beside the other web-only paths. Do not add it to `APP_ROUTES`. Do not add a `/value-for-value` route. Do not add a `tab` on `/settings`. A settings tab is hidden from a signed-out visitor, and connect is not a login wall.

`page.tsx` matches `apps/web/src/app/settings/page.tsx`: `generateMetadata` returns `buildNoindexMetadata()`. The default export renders `ValueForValueSettingsClient` and nothing else. Do not call `getSSRAuthService`. Connection state is on this browser.

In `SEO_ROUTE_POLICIES`, add `{ class: 'noindex', pathPattern: '/settings/value-for-value' }` immediately after the `/settings` row. In `routeSeoPolicy.test.ts`, expect `classFor('/settings/value-for-value')` to be `noindex` in the existing auth/utility test.

## Settings link

In `Settings.tsx`, above `ListHeader`, render `Button` from `@podverse/ui` with `href={ROUTES.VALUE_FOR_VALUE}` and `variant="secondary"`. The label is `useTranslations('media_player')('value_for_value')`, which is already `Value for Value`. Do not add a catalog key for this link. The button is outside the tab conditions, so it shows on every tab, signed in or signed out. Do not wrap `Button` in an anchor. Do not add an account-menu row in `NavBar.tsx`.

Area J links the boost form's Set up and Reconnect controls at `ROUTES.VALUE_FOR_VALUE` plus `?from=boost`. Area J does not edit this page.

## Agreement before the wallet list

`ValueForValueSettingsClient` is a client component. Read `useAccount().loggedInAccount`, `useConfig().public.legal.valueForValueAgreement.version`, and `useSearchParams()`.

Call `getValueForValueAgreementChoice` from `@podverse/helpers` only when `loggedInAccount` is non-null and `version !== ''`. A null account is signed out. An empty version is still loading. Do not treat that empty string as a No, and do not call `isValueForValueAgreementPromptRequired`.

| Viewer | What the page renders |
| --- | --- |
| Signed out | The wallet page. No agreement gate. |
| Signed in, version `''` | The wallet page. No agreement sentence and no gate. |
| Signed in, choice `undecided` or `stale_acceptance` | `ValueForValueAgreementGate` only. No `MainHeader`, no `MainWrapper`, no wallet list. |
| Signed in, choice `allowed` | The wallet page, with the accepted sentence. No review button. |
| Signed in, choice `opted_out` | The wallet page, with the declined sentence and `Review Agreement`. |
| `reviewing` is true | The gate only, including when the choice is already `opted_out`. |

`reviewing` starts false. `Review Agreement` sets it true. The gate's `onDecided` sets it false. Plan 45's gate writes the account with `setLoggedInAccount` before `onDecided`, so the next render sees the new choice. A Yes lands on the wallet page with the accepted sentence. A No lands on the wallet page with the declined sentence. Do not leave the gate up after Yes or after No, unless they press Review Agreement again.

The gate is the whole view because `AgreementScreen` renders a `<main>` and an `h1`. Do not mount it under `MainHeader` or `MainWrapper`.

There is no control that changes an `allowed` answer to No. A newer agreement version comes back as `stale_acceptance`, and the gate shows again.

## Wallet page

When the table above says the wallet page, copy the chrome from `SettingsClient`:

- `MainHeader` title `t('media_player.value_for_value')`
- `MainWrapper`, `MainSidebarLayout`, `MainColumnStack`
- `FormMaxWidth` and `FormStack` from `@podverse/ui`

Root `data-testid="value-for-value-settings"`.

`useTranslations()` with no namespace is the root translator. Pass full catalog keys to it, including `method.labelKey` and `boostRailLabelKey(rail)` from `@podverse/v4v-helpers`.

Rails are the unique `rail` values of `BOOST_PAYMENT_METHODS` whose `surfaces` include `'web'`, in registry order. For each rail, render an `h2` from `boostRailLabelKey(rail)` and the methods from `boostPaymentMethodsForRail(rail, 'web')`. Today that is Lightning, then WebLN, then NWC. Do not hardcode a second rail. Do not render PayPal, Patreon, or Buy Me a Coffee. Those descriptors are not on this surface.

Section ids:

- rail: `value-for-value-rail-${rail}`
- method: `value-for-value-method-${method.key}`

The method section is `aria-labelledby` the `h3` that shows the method label. The `h3` id is `value-for-value-label-${method.key}`.

`switch (method.key)` handles `'webln'` and `'nwc'` and has no default arm. A new key should fail the build until this page renders it.

### Remembered default

`apps/web/src/utils/value/boostPaymentMethodPreference.ts`:

```ts
export type BoostPaymentMethodPreferenceWrite = {
  prefs: BoostPaymentMethodPreferences;
  saved: boolean;
};

export const readBoostPaymentMethodPreferences = (): BoostPaymentMethodPreferences;
export const writePreferredBoostPaymentMethod = (
  rail: string,
  methodKey: string
): BoostPaymentMethodPreferenceWrite;
```

The storage string is `podverse.boost.payment_method_by_rail`. Read and write use that string only when `Object.values(LOCAL_STORAGE)` includes it. When it does not, `read` returns `{}` and `write` returns `{ prefs: {}, saved: false }`. Do not edit `localStorage.ts`. Do not add a second key.

`read` uses `parseBoostPaymentMethodPreferences`. When `localStorage` is missing, or `getItem` throws, return `{}`. `write` reads, calls `withPreferredBoostPaymentMethod`, then `serializeBoostPaymentMethodPreferences`, then `setItem`. Return `{ prefs: <the object just written, parsed back>, saved: true }`. When `setItem` throws, return `{ prefs: <the previous read>, saved: false }` and do not throw. The thrown value is not copied into a new error or a toast.

The page keeps prefs in `useState<BoostPaymentMethodPreferences>({})`. A `useEffect` on mount calls `read` and `setPrefs`. Do not read `localStorage` during render. `preferredBoostPaymentMethodKey(prefs, rail)` is the default for that rail.

Each method section shows one of these, never both:

- When the preferred key equals `method.key`, the text `Default`. No button.
- Otherwise a `Button` `type="button"` named `Set as Default`.

The click calls `writePreferredBoostPaymentMethod(rail, method.key)`. On `saved: true`, `setPrefs(result.prefs)`. On `saved: false`, `showToast(t('value.payment_methods.default_error'), 'error')` from `../../components/Toast/Toast` and leave the previous prefs. An in-flight ref returns immediately on a second click. Do not rely on `disabled` alone. Set as Default is allowed when the method is not connected. Do not write a default on load.

Area J calls these two functions when a chip is tapped. Area J does not read or write this `localStorage` key itself.

### WebLN

Import `weblnPaymentMethodAdapter` from `apps/web/src/utils/value/webln.ts`. Do not call `createWeblnPaymentMethodAdapter`.

```ts
useSyncExternalStore(
  weblnPaymentMethodAdapter.subscribe,
  weblnPaymentMethodAdapter.getState,
  () => BOOST_PAYMENT_STATE_CHECKING
)
```

`boostPaymentMethodDisplay(state)` picks the row.

| `tone` | What shows |
| --- | --- |
| `pending` | `LoadingSpinner` from `@podverse/ui` and the sentence `value.payment_methods.status.checking`. The section is `aria-busy="true"`. No Set Up, Reconnect, or Disconnect. |
| `connected` | `StatusBadge` `variant="success"` with `value.payment_methods.status.connected`. Disconnect button. |
| `reconnect` | `StatusBadge` `variant="warning"` with `value.payment_methods.status.reconnect`. Reconnect button. |
| `not_connected` | `StatusBadge` `variant="neutral"` with `value.payment_methods.status.not_connected`. Set Up button. |
| `unavailable` | The sentence `value.payment_methods.status.unavailable`. No button. |

The badge text is the status. Do not add a color class. `StatusBadge` `success` is the green connected indicator.

Set Up and Reconnect both call `weblnPaymentMethodAdapter.connect()`. A ref blocks a second call while the first is in flight, set before the await and cleared in `finally`. Ignore `{ outcome: 'in_flight' }`. `connect` does not reject.

When the result is `{ outcome: 'not_connected', reason: 'unavailable' }`, keep a local notice and show `value.payment_methods.webln.unavailable` in a node with `role="alert"` and `data-testid="value-for-value-webln-error"`. Clear that notice at the start of the next `connect`, and when the status is `connected`, `connecting`, or `needs_reconnect`.

When the status is `needs_reconnect` or `error`, the same alert node shows one sentence:

| State | Key |
| --- | --- |
| `needs_reconnect` / `permission_denied` | `value.payment_methods.webln.permission_denied` |
| `error` / `timed_out` | `value.payment_methods.webln.timed_out` |
| `error` / `unknown` | `value.payment_methods.webln.failed` |

WebLN has no other reconnect reason. Do not show `error.message`. Do not log the result.

Disconnect uses `window.confirm` with `value.payment_methods.webln.disconnect_confirm`. Cancel leaves the adapter alone. Confirm calls `weblnPaymentMethodAdapter.disconnect()`. There is no paste field and no Alby Hub button on this section.

The status wrapper is `aria-live="polite"`. The alert is not the status wrapper.

### NWC

The NWC section is the `h3`, the default control, and `<NwcConnectPanel />` from `apps/web/src/components/Value/NwcConnectPanel.tsx`. Do not add a Set Up button, a status badge, or a second disconnect. The panel already shows connection status, the three connect actions, errors, and disconnect. Do not import `nwcController.ts`. Do not pass props. The panel calls `resume()` and strips `nwc_state` from the query. Leave every other query param, including `from`.

### Back to the boost form

When `searchParams.get('from') === 'boost'`, the first item in `FormStack` is a `Button` `type="button"` whose label is `value.payment_methods.back_to_boost`. `onClick` is `router.back()`. Any other `from` value shows no back button. Do not read `from` as a URL. Do not put the amount, the message, the sender name, or a wallet secret in the query.

`ModalsProvider` stays mounted across client navigation, and closing the boost modal unmounts the form. Area J keeps the form by writing `sessionStorage` key `podverse.boost.form_draft` before it closes the modal and `router.push`es this route with `?from=boost`. The JSON is `{ channelIdText: string, itemIdText: string | null, creatorAmount: number, appAmount: number, senderName: string, message: string }`. Area J reads it on return, reopens the same boost, applies those fields, and then removes the key. This page does not read or write that key. Session end does not need to clear it. It holds no wallet secret.

## Catalog keys for area L

Consumer originals, all four locales. This plan does not edit catalog JSON. English labels and buttons are title case. Sentences stay sentence case. Do not copy English title case into es, fr, or el-GR. Do not write a brand name in a string.

Already named, and this page translates them. Area L writes them if the catalog does not have them yet. Do not change the English:

| Key | English |
| --- | --- |
| `media_player.value_for_value` | Value for Value |
| `value.payment_methods.webln.label` | WebLN |
| `value.payment_methods.nwc.label` | NWC |

New keys:

| Key | English |
| --- | --- |
| `value.payment_methods.status.connected` | Connected |
| `value.payment_methods.status.not_connected` | Not Connected |
| `value.payment_methods.status.reconnect` | Reconnect |
| `value.payment_methods.status.checking` | Checking the wallet. |
| `value.payment_methods.status.unavailable` | This payment method is not available here. |
| `value.payment_methods.action.set_up` | Set Up |
| `value.payment_methods.action.reconnect` | Reconnect |
| `value.payment_methods.action.disconnect` | Disconnect |
| `value.payment_methods.action.set_default` | Set as Default |
| `value.payment_methods.action.default` | Default |
| `value.payment_methods.back_to_boost` | Back to Boost |
| `value.payment_methods.default_error` | Could not save the default wallet. Try again. |
| `value.payment_methods.agreement.accepted` | You accepted the current Value for Value agreement. |
| `value.payment_methods.agreement.declined` | You have not accepted the current Value for Value agreement. |
| `value.payment_methods.agreement.review` | Review Agreement |
| `value.payment_methods.webln.unavailable` | No browser wallet is available. Install one, then try again. |
| `value.payment_methods.webln.permission_denied` | The browser wallet did not allow payments. Connect again. |
| `value.payment_methods.webln.timed_out` | The browser wallet did not respond. Try again. |
| `value.payment_methods.webln.failed` | Could not connect. Try again. |
| `value.payment_methods.webln.disconnect_confirm` | Disconnect this browser wallet on this device? The browser may still allow this site. |

`value.types.lightning.label` already exists. Use `boostRailLabelKey`. Do not add a second Lightning key.

Areas J and K use the `status` and `action` keys for the chip row and the Set up / Reconnect button. They do not invent a second Connected string. Agreement prose stays in area D's Markdown. Login copy stays `authentication.login_required`. Do not reuse `v4v.alby.*` or `value.nwc.*` for WebLN.

## Preference unit tests

Each case uses a fresh `localStorage` and restores it afterward.

- `read` with no stored value returns `{}`.
- `read` of `'[]'`, `'nope'`, and `'{"__proto__":"x"}'` returns `{}`.
- `writePreferredBoostPaymentMethod('lightning', 'nwc')` returns `saved: true` and prefs `{ lightning: 'nwc' }`. A following `read` returns the same prefs.
- A second write `('lightning', 'webln')` replaces `lightning` and leaves no `nwc` key at the top level.
- When `setItem` throws, `write` returns `saved: false`, the previous prefs, and does not throw. The error message is not present on the return value.
- When `LOCAL_STORAGE` has been copied without the preference string, `read` returns `{}` and `write` returns `saved: false`. Restore the real `LOCAL_STORAGE` after that case. Do not delete the key from the constants file.

Do not subscribe to `weblnPaymentMethodAdapter` in these tests.

## Out of scope

Payment, the boost form, chip rows, catalog JSON, the NWC panel's internals, WebLN's adapter, secret storage, the sign-in gate, the agreement endpoint, and mobile Value for Value. Do not add a Content-Security-Policy. Do not add a camera. Do not call `getPaymentProvider`.
