**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 55 — NWC connect screen

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Add the NWC connect screen for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R3, R18, R19, R26, R31, R33, R71, R79, R89, R90

## Runs after

52

## Files

apps/mobile/src/screens/v4v/NwcConnectScreen.tsx
apps/mobile/src/v4v/nwc/nwcController.ts
apps/mobile/src/v4v/nwc/nwcCallbackPath.ts
apps/mobile/src/v4v/nwc/nwcCallbackPath.test.ts
apps/mobile/src/navigation/index.tsx
apps/mobile/src/navigation/notificationStack.ts
apps/web/src/components/Value/NwcConnectPanel.tsx
apps/web/src/components/Value/NwcConnectPanel.module.css
apps/web/src/utils/value/nwcController.ts
apps/mobile/e2e/v4v-nwc-connect.yaml
apps/mobile/src/auth/AuthProvider.tsx
apps/web/src/lib/auth/signOutThisBrowser.ts
apps/web/src/components/Auth/AuthSessionChecker.tsx
apps/web/src/components/Modal/ModalAuthLogin.tsx

## Tests

- `nwcCallbackPath.test.ts` for the path helper.
- Maestro flow `apps/mobile/e2e/v4v-nwc-connect.yaml`. One flow file. The operator picks the device. No Playwright spec: the website panel has no page until area G mounts it.
- No API integration test. No operator command in this plan.

## Release scratchpad

```
## Nostr Wallet Connect
- Surfaces: web, mobile
- Change: A listener can connect a Lightning wallet with Nostr Wallet Connect on the phone and on the website. The connection stays on the device and is cleared on sign-out. The wallet sets the spending limit.
- Who notices: listeners who boost, on builds where Value for Value is shown
- Operator steps: none
```

The relay default needs no operator step. `EXPO_PUBLIC_MOBILE_V4V_ENABLED` is unchanged: store builds leave it unset, and a phone build that should show this screen sets it to `1` before the Expo bundle is built.

## Paste, not a camera

There is no scan button and no `expo-camera` dependency. Expo's camera barcode scanner pulls in Play Services and ML Kit, which fails the free-software Android dependency scan. #770's NWC libraries stay JavaScript. The paste field accepts the same string a QR encodes. Wallets that show a QR also offer copy. No camera permission. No native rebuild for a scanner.

## What the listener can do

Three actions, on both surfaces, and no fourth:

1. **Connect a Wallet** calls `connect()`. That opens `nostr+walletauth://…`.
2. **Connection String** plus **Connect** calls `connectWithUri` with the field value.
3. **Alby Hub** calls `openAlbyHub()`. That opens `https://my.albyhub.com/apps/new` with the public query params from plan 52.

When state is `needs_reconnect`, the first button's label is **Reconnect** and it still calls `connect()`. Paste and Alby Hub stay on screen.

While state is `connecting`, or a connect promise is in flight, every action handler returns immediately. Use a ref the way `AlbyProviderScreen` uses `connectInFlight`, set before the await and cleared in `finally`. The controller also returns `{ outcome: 'in_flight' }`. Do not rely on a disabled prop alone.

After `connectWithUri` settles, set the field to `''` whether the result was connected or not. The error text, the test id, and the accessible name never include the field value or a `nostr+walletconnect://` string.

This screen does not call `isValueForValueAgreementAllowed`. Connecting is not a payment.

## Phone screen

`NwcConnectScreen` uses `MobileScreenContainer`, `Card`, `FormActions`, `LoadingSection`, `ConfirmDialog`, `TextField`, `useThemedStyles`, `formActionsTopGap`, and `settingsCardInnerGap`. Match `AlbyProviderScreen`. No drag-to-dismiss. The More stack title is the catalog title. Do not add a second header.

`TextField` props: `eyebrow` is `value.nwc.paste_label`, `placeholder` is `value.nwc.paste_placeholder` (different string), `accessibilityLabel` is the eyebrow text, `autoCapitalize="none"`, `autoCorrect={false}`, `autoComplete="off"`, `testID="nwc-connect-paste"`.

When `getMobileConfig().isV4vEnabled` is false, render `MobileScreenContainer` with `testID="nwc-connect-screen"` and the sentence `value.nwc.build_unavailable`. No connect actions, no paste field, no Hub button.

When state is `checking`, render the same container and `LoadingSection`.

When state is `connected`, show `value.nwc.status_connected`, the balance row, the Lightning Address row, and **Disconnect**. Balance uses `value.nwc.balance_sats` with `{count}` when `balanceSats` is a number, and `value.nwc.balance_unavailable` when it is null. Address shows the stored address, or `value.nwc.no_lightning_address` when it is null. Do not show the pubkey.

Disconnect opens `ConfirmDialog`. Confirm calls `disconnect()`. Title `value.nwc.disconnect_title`. Body `value.nwc.disconnect_confirm`.

Other states show the three actions. `connecting` also shows `value.nwc.waiting`. A non-null `lastConnectFailure()` shows one sentence:

| Failure | Key |
| --- | --- |
| `invalid` | `value.nwc.invalid` |
| `timed_out` | `value.nwc.timed_out` |
| `unavailable` | `value.nwc.unavailable` |
| `encryption_unsupported` | `value.nwc.encryption_unsupported` |
| `failed` | `value.nwc.failed` |

`needs_reconnect` also shows one sentence from the reason:

| Reason | Key |
| --- | --- |
| `revoked` | `value.nwc.revoked` |
| `expired` | `value.nwc.expired` |
| `budget_exhausted` | `value.nwc.budget_exhausted` |
| `permission_denied` | `value.nwc.permission_denied` |
| `credential_unreadable` | `value.nwc.credential_unreadable` |

The error `Text` uses `accessibilityLiveRegion="polite"` and `testID="nwc-connect-error"`.

testIDs: `nwc-connect-screen`, `nwc-connect-wallet`, `nwc-connect-paste`, `nwc-connect-paste-submit`, `nwc-connect-hub`, `nwc-connect-error`, `nwc-connect-disconnect`.

## Phone wiring

`apps/mobile/src/v4v/nwc/nwcController.ts` builds one controller:

- store: plan 51's phone store
- `openUrl`: `Linking.openURL`
- `appName`: `mobileBrandName()`
- `relayUrl`: `getMobileConfig()`'s resolved NWC relay
- `allowInsecureRelay`: `getMobileNodeEnvFromEnv() !== 'production'`
- `returnTo`: `null` (Hub drops a custom-scheme return)
- `verifyEvent` from `nostr-tools`

Export `disconnectNwc` and `resumeNwcApproval`. Do not read Secure Store at module import.

Subscribe to `AppState`. When the next state is `active`, call `resume()`. The navigator imports this module, so the subscription exists even when this screen is not focused.

`isNwcCallbackPath` is true only when the path, after the scheme and query are removed, is exactly `nwc/callback`. Extra segments are false. `alby/callback` is false. The function does not read query keys.

## Phone navigation

`apps/mobile/src/navigation/index.tsx` is large. Grep `MoreValueProviderAlby` and `isAlbyOAuthCallbackPath`. Read each window. Do not load the whole file.

Add `MoreNwcConnect` beside `MoreValueProviderAlby` in the route-name object, the path map (`more/value-providers/nwc`), the param list (`undefined`), and `MoreStack.Screen` (`component={NwcConnectScreen}`, title `t('value.nwc.title')`). Leave `MoreValueProviderAlby` in place.

In `resolveMobileDeepLinkState`, when `isNwcCallbackPath(path)` return `undefined`, same as the Alby callback, so a callback does not build a navigation state.

In the pending-deep-link effect, before `resolveMobileDeepLinkAction`:

```ts
if (isNwcCallbackPath(pendingDeepLinkUrl)) {
  void resumeNwcApproval();
  onConsumePendingDeepLink();
  return;
}
```

Do not log `pendingDeepLinkUrl`. Do not navigate from that URL. Do not read `secret`, `relay_url`, `wallet_pubkey`, or `lud16` from it. A callback does not finish the connection and does not reset the timeout. `resume` does that from the pending record.

A link opened while the app is running navigates and does not reset the root. The callback is not a content route, so it is consumed instead of dispatched.

## Website panel

`NwcConnectPanel` is a client component. Area G mounts it. This plan does not add a page.

Same three actions, same catalog keys, same failure map. Root `data-testid="nwc-connect-panel"`. Action test ids match the phone. Use `Button` and `TextInput` from `@podverse/ui`. The eyebrow and the placeholder are the two different keys. `autoComplete="off"`. `spellCheck={false}`.

Disconnect uses `window.confirm` with `value.nwc.disconnect_confirm`, the same confirm the website already uses for delete. Cancel leaves the connection.

The error node has `role="alert"`.

Layout is `NwcConnectPanel.module.css`. Do not add a design token. Stack the status, the error, the actions, and the field with the existing spacing variables the settings panels already use.

`apps/web/src/utils/value/nwcController.ts` builds the controller on first call from the browser. Export that function as `getWebsiteNwcController`. Every later call returns the same controller. The panel, sign-out, and area J import that name. Do not export a second controller. `openUrl` is `window.location.assign`. `appName` is `config.public.brand.name`. `relayUrl` is `config.public.nwcRelayUrl`. `allowInsecureRelay` is `process.env.NODE_ENV !== 'production'`. `returnTo` is `window.location.origin + window.location.pathname` when the protocol is `http:` or `https:`. Plan 52 appends `nwc_state`. Do not put the secret in that URL.

On mount, call `getWebsiteNwcController().resume()`. If the query has `nwc_state`, remove that param with `history.replaceState` and leave every other param. The query is not proof of approval.

There is no website Value-for-Value flag. The panel shows the actions whenever it is mounted.

## Session end calls disconnect

Replace plan 51's storage-only clear with the controller disconnect, which calls that clear and drops the in-memory secret:

- `clearSession` awaits `disconnectNwc()` before `setStatus('anonymous')`.
- `signOutThisBrowser` awaits `getWebsiteNwcController().disconnect()` before `reqAuthLogout`.
- `AuthSessionChecker` awaits that same call before `reqAuthLogout` when `ssrShouldLogout` is true.
- `ModalAuthLogin` calls it immediately before each successful-login `window.location.reload()`.

`disconnect` is safe when nothing is stored. Keep `dropLegacyAlbyWalletSecrets()` in `hydrateFromSecureStorage`.

## Catalog keys for area L

Consumer originals, all four locales. English is title case for labels and buttons, sentence case for sentences. Do not copy English title case into es, fr, or el-GR. Do not write the brand name in a string. `{count}` stays in the sats string.

| Key | English |
| --- | --- |
| `value.nwc.title` | Lightning Wallet |
| `value.nwc.connect` | Connect a Wallet |
| `value.nwc.reconnect` | Reconnect |
| `value.nwc.paste_label` | Connection String |
| `value.nwc.paste_placeholder` | Paste the string from the wallet |
| `value.nwc.paste_action` | Connect |
| `value.nwc.hub` | Alby Hub |
| `value.nwc.waiting` | Waiting for the wallet to approve. |
| `value.nwc.checking` | Checking the wallet. |
| `value.nwc.build_unavailable` | Value for Value is not available on this build. |
| `value.nwc.unavailable` | No wallet opened. Paste a connection string instead. |
| `value.nwc.invalid` | That connection string could not be read. |
| `value.nwc.timed_out` | The wallet did not respond. Try again. |
| `value.nwc.failed` | Could not connect. Try again. |
| `value.nwc.encryption_unsupported` | This wallet's encryption is not supported. |
| `value.nwc.disconnect` | Disconnect |
| `value.nwc.disconnect_title` | Disconnect Wallet |
| `value.nwc.disconnect_confirm` | Disconnect this wallet on this device? You can also revoke it in the wallet. |
| `value.nwc.status_connected` | Connected |
| `value.nwc.balance` | Balance |
| `value.nwc.balance_sats` | {count} sats |
| `value.nwc.balance_unavailable` | Balance is unavailable right now. |
| `value.nwc.lightning_address` | Lightning Address |
| `value.nwc.no_lightning_address` | This wallet has no Lightning Address. |
| `value.nwc.revoked` | The wallet disconnected this app. Connect again. |
| `value.nwc.expired` | The wallet connection expired. Connect again. |
| `value.nwc.budget_exhausted` | The wallet spending limit was reached. Connect again in the wallet. |
| `value.nwc.permission_denied` | The wallet did not allow payments. Connect again. |
| `value.nwc.credential_unreadable` | The saved wallet could not be read. Connect again. |

Also keep area A's `value.payment_methods.nwc.label`. Do not reuse `v4v.alby.*` strings.

The website panel uses `value.nwc.checking` while state is `checking`, with `aria-busy="true"`.

## Maestro

`apps/mobile/e2e/v4v-nwc-connect.yaml`:

- `runFlow: shared/launch-and-connect.yaml`
- `openLink: podverse-next://more/value-providers/nwc`
- `runFlow: shared/confirm-ios-open-dialog.yaml`
- `extendedWaitUntil` visible id `nwc-connect-screen`, timeout `${TIMEOUT_SLOWEST}`
- `assertVisible` id `nwc-connect-wallet` and id `nwc-connect-paste`
- `takeScreenshot: v4v-nwc-connect`
- `openLink: podverse-next://nwc/callback?secret=should-not-stick`
- `runFlow: shared/confirm-ios-open-dialog.yaml`
- `assertNotVisible: "should-not-stick"`
- `assertVisible` id `nwc-connect-screen`
- `assertNotVisible` id `nwc-connect-disconnect`

Do not tap Connect a Wallet, Alby Hub, or the paste button. Do not change `apps/mobile/e2e/v4v-providers.yaml`.

## Out of scope

Payment, Alby source deletion (plan 56), catalog JSON (area L writes the keys; this plan does not edit catalog files), the More list row (area H), and the settings page (area G). Do not edit `ValueProvidersScreen.tsx`. Do not add a route under `apps/web/src/app`. Do not add `expo-camera`. Do not edit `packages/v4v-btc-ln/src/index.ts`. No app spending cap. No stored budget. No camera.
