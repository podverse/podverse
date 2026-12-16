**Cursor model:** Opus 5.5 · **Reasoning:** high

# 51 — NWC secret storage

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Store the NWC connection on the device for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R18, R19, R26, R31, R33, R42, R43, R44, R46, R53, R54, R55, R78, R80, R81, R84, R91

## Runs after

10, 50

## Files

apps/mobile/src/v4v/nwc/nwcSecretStore.ts
apps/mobile/src/v4v/nwc/nwcSecretStore.test.ts
apps/mobile/src/auth/AuthProvider.tsx
apps/mobile/src/prefs/prefsStore.ts
apps/mobile/src/prefs/prefsStore.test.ts
apps/web/src/constants/localStorage.ts
apps/web/src/utils/value/nwcBrowserStore.ts
apps/web/src/utils/value/nwcBrowserStore.test.ts
apps/web/src/lib/auth/signOutThisBrowser.ts
apps/web/src/components/Auth/AuthSessionChecker.tsx
apps/web/src/components/Modal/ModalAuthLogin.tsx

## Tests

Unit tests with an injected memory store. No API integration test. No Playwright spec. No operator command. `AuthProvider` has no unit harness; the clear function is what the test calls.

- Round-trip connection, pending, and display through the memory store. A thrown `setItem` error does not include the secret in `error.message` (the store uses a fixed message).
- `clearNwcDeviceConnection` and `clearNwcBrowserConnection` remove the connection and the preference key. A following read is absent. `boost.sender_name` is not a key this module touches.
- `dropLegacyAlbyWalletSecrets` deletes `v4v.alby.tokens` when the fake store recorded it under `WHEN_UNLOCKED`.
- A stored JSON object with an extra `max_amount` field fails the guard and is deleted on read.
- `prefsStore.test.ts` empty snapshot includes `boost.payment_method_by_rail: null` beside `boost.sender_name`.

## Release scratchpad

none

## Decisions recorded here

These are closed. Do not build them.

- **R53.** There is no Podverse per-boost maximum. The send path does not cap the amount. Area I must not add one.
- **R54.** Podverse does not ask the listener to set a budget and does not store one. The wallet's approval screen is the budget.
- **R84.** The saved record has no `max_amount` and no `budget_renewal`. Plan 52 omits both from the approval link.

## Where the secret lives

The connection secret never goes to the Podverse API, a cookie, a log, or analytics. It is not tagged with a plan number in code.

**Phone.** `expo-secure-store` with `keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`. Do not pass `requireAuthentication` (a boost happens while the app is open). Do not pass `keychainService`. Do not copy Alby's `WHEN_UNLOCKED` option.

On Android, Expo's Secure Store uses the `SecureStore` shared-preferences name, which `node_modules/expo-secure-store/android/src/main/res/xml/secure_store_backup_rules.xml` and `secure_store_data_extraction_rules.xml` exclude from cloud backup and device transfer (`domain="sharedpref"` path `SecureStore`). Do not add another backup rule.

**Website.** `localStorage`, so a refresh keeps the connection. Not `sessionStorage`. Not a cookie. Any script on the page can read `localStorage`. Do not add a second encryption layer. Plan 52's approval still verifies the wallet event; storage encryption would not stop a page script.

Keys, added on `LOCAL_STORAGE` in `apps/web/src/constants/localStorage.ts` and as named constants on the phone:

| Record | Phone Secure Store key | Website `localStorage` key |
| --- | --- | --- |
| Saved connection | `v4v.nwc.connection` | `podverse.nwc.connection` |
| Pending approval | `v4v.nwc.pending` | `podverse.nwc.pending` |
| Display cache | `v4v.nwc.display` | `podverse.nwc.display` |
| Remembered method | AsyncStorage `boost.payment_method_by_rail` | `podverse.boost.payment_method_by_rail` |

Secure Store keys stay inside the documented alphabet (letters, digits, `.`, `-`, `_`).

Do not clear `boost.sender_name`.

Register `boost.payment_method_by_rail` in `prefsStore.ts` beside `boost.sender_name`: `PrefKey`, `PrefValueMap`, `PREF_KEYS`, `createEmptySnapshot`, the `getPref` and `setPref` overloads, the string branch in `getPref` that already returns `boost.sender_name`, and the hydrate switch. `clearPref('boost.payment_method_by_rail')` removes it. The value is the JSON from plan 10's `serializeBoostPaymentMethodPreferences`. This plan only registers the key and clears it. Area K reads it.

## Record shapes

Connection JSON, and nothing more:

```ts
{ walletPubkey: string; secret: string; relays: string[]; lud16: string | null }
```

Pending JSON:

```ts
{ appSecret: string; appPubkey: string; state: string; relayUrls: string[]; startedAtMs: number }
```

Display JSON has no secret:

```ts
{ balanceSats: number | null; address: string | null; capabilities: Array<'invoice' | 'keysend'> }
```

Writes go through `parseNwcConnectionString` for a connection that was pasted, and through a small `isNwcStoredConnection` / `isNwcPendingApproval` / `isNwcDisplayCache` guard for reads. A record that fails the guard is deleted and read as absent. A read that throws is `credential_unreadable` for the connection key (plan 52). Do not treat an unreadable store as signed-out and do not call `clearSession` from the store.

The store functions take an injected `getItem` / `setItem` / `deleteItem`. The phone default uses Secure Store. The website default uses `localStorage`. Neither default is called at module import time. Neither function calls `fetch`.

`clearNwcDeviceConnection()` deletes connection, pending, and display, and `clearPref('boost.payment_method_by_rail')`. `clearNwcBrowserConnection()` removes the four website keys. Both are safe when the keys are already absent. Neither logs the value. On failure, the phone function `console.warn`s the fixed string `Failed to clear the wallet connection during session reset` and still attempts the remaining deletes.

## Session end

The in-memory secret lives in plan 52's controller. This plan's clear functions only delete storage. Session end calls these clear functions and finishes before the next account can act. Plan 55 replaces each of those call-site clears with the controller `disconnect()`, and `disconnect` calls the same clear and drops the memory copy. `AuthProvider.tsx` is large: grep `clearSession` and `hydrateFromSecureStorage` and read those windows. Do not edit `apps/mobile/src/v4v/alby/**` here. Do not add a Content-Security-Policy header.

**Phone.** In `clearSession`, after `advanceAuthSessionGeneration()` and beside the add-by-RSS credential clear, `await` the NWC clear before `setStatus('anonymous')`. Do not add a `SyncProvider` effect. An unreadable Secure Store during auth bootstrap still retries; it does not call `clearSession`.

**Phone, first launch.** At the start of `hydrateFromSecureStorage`, `await dropLegacyAlbyWalletSecrets()`. This runs on every cold start, including when the listener never opens the wallet screen. It deletes these keys and ignores a missing key:

- `v4v.alby.tokens`
- `v4v.alby.display`
- `v4v.alby.oauth_pending`

Those keys were written with `WHEN_UNLOCKED`. Delete each key once with `WHEN_UNLOCKED` and once with `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, so iOS finds the old item. Do not read the value into a log.

**Website.** `signOutThisBrowser` removes the NWC keys before `reqAuthLogout`. `SessionEndedNotice` already calls `signOutThisBrowser`, so it does not need a second call.

`AuthSessionChecker` does not call `signOutThisBrowser`. When `ssrShouldLogout` is true, call `clearNwcBrowserConnection()` before `reqAuthLogout`.

`ModalAuthLogin` reloads after a successful sign-in (the success path, the backup-codes path, and the other `window.location.reload()` in that file). Call `clearNwcBrowserConnection()` immediately before each of those reloads. A login that replaces the session without a sign-out must not keep the previous wallet. The secret is already gone after a normal sign-out, so a same-account sign-in has nothing to keep.

## Website script inventory (for area M)

Do not add a Content-Security-Policy. This set only records what the website already loads.

- No `Content-Security-Policy` header in Next config, `infra/k8s`, or nginx config.
- First-party inline script: `RuntimeConfigScript` from `@podverse/ui`, mounted by `apps/web/src/components/Head/RuntimeConfigScript.tsx` from `apps/web/src/app/layout.tsx`.
- Inline style: `#pv-custom-theme-variables`.
- Fonts are self-hosted Roboto (font-preloads).
- Cloudflare Web Analytics loads `https://static.cloudflareinsights.com/beacon.min.js` with id `cloudflare-web-analytics` only when `ConsentGatedIntegrations` allows it (`cookieConsentAllowsWebAnalytics`). The component is `packages/integrations-web/src/integrations/cloudflare/webAnalytics/CloudflareWebAnalyticsScript.tsx`, mounted from `apps/web/src/providers/Providers.tsx`.
- PayPal JS SDK loads through `@paypal/react-paypal-js` `PayPalScriptProvider` in `apps/web/src/app/checkout/CheckoutPayPalButtons.tsx`, and only on checkout. The client id is `NEXT_PUBLIC_PAYPAL_CLIENT_ID`.
- The web-push service worker URL is same-origin (`ensureWebPushServiceWorkerScriptUrl`).

Any script on the page can read the NWC secret in `localStorage`. The secret must not be placed in a URL, a `data-*` attribute, or an analytics call. Plan 55 clears the paste field after submit.

## Out of scope

The approval link, the connect screen, Alby source deletion (plan 56), and payment. No per-boost cap. No budget field.
