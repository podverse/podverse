**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 56 — Remove Alby OAuth

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Remove Alby OAuth from the phone for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R18, R31, R33, R77, R90, R91

## Runs after

51, 55

## Files

apps/mobile/src/v4v/alby/albyHttp.ts
apps/mobile/src/v4v/alby/albyHttp.test.ts
apps/mobile/src/v4v/alby/albyProtocol.ts
apps/mobile/src/v4v/alby/albyProtocol.test.ts
apps/mobile/src/v4v/alby/albySession.ts
apps/mobile/src/v4v/alby/albySession.test.ts
apps/mobile/src/v4v/alby/index.ts
apps/mobile/src/v4v/alby/index.test.ts
apps/mobile/src/config/env.ts
apps/mobile/src/config/index.ts
apps/mobile/src/navigation/index.tsx
apps/mobile/src/navigation/notificationStack.ts
apps/mobile/.env.example
apps/mobile/fdroid/build.env.example
scripts/mobile/dev-e2e.sh
apps/mobile/e2e/HOW-TO-RUN.md

## Tests

`apps/mobile/src/v4v/alby/index.test.ts` asserts `isAlbyOAuthCallbackPath` is false and `connectAlby` resolves `{ status: 'failed' }`. `isAlbyConfigured()` follows `getMobileConfig().isV4vEnabled` (mock the config module). No API integration test. No new Maestro flow. `v4v-providers.yaml` and `v4v-nwc-connect.yaml` stay as they are. No operator command.

## Release scratchpad

```
## Alby OAuth removal
- Surfaces: mobile
- Change: The phone no longer connects to Alby with OAuth. The four EXPO_PUBLIC_ALBY values are unused. A phone that still has Alby tokens from an earlier build drops them on launch and shows the wallet as not connected.
- Who notices: listeners who had connected Alby on a v5 build
- Operator steps: Do not set an Alby OAuth client id. Value for Value still shows only when EXPO_PUBLIC_MOBILE_V4V_ENABLED is 1.
```

## Stub

`apps/mobile/src/v4v/alby/index.ts` keeps the symbols the other files already import, so those files compile until areas H, I, and K stop importing them. The last of those areas deletes this file.

Export:

- `ALBY_PROVIDER_KEY` = `'alby'`
- types `AlbyAccountSnapshot`, `AlbyConnectResult`, `AlbyKeysendPayment`, `AlbyKeysendPaymentResult`, `AlbyInvoicePaymentResult` with the fields those files use today
- `class AlbyProviderError` with `kind` and `httpStatus`, same constructor shape as today
- `isAlbyConfigured()` returns `getMobileConfig().isV4vEnabled`
- `getAlbyAccountSnapshot()` returns `null`
- `subscribeAlbyConnection(listener)` returns an unsubscribe function and does not call the listener
- `loadAlbyConnection()` resolves
- `connectAlby()` resolves `{ status: 'failed' }` and does not open a browser, a WebView, or an auth session
- `disconnectAlby()` resolves
- `refreshAlbyAccount()` resolves `null`
- `payAlbyInvoice()` and `sendAlbyKeysends()` throw `new AlbyProviderError('not_connected', null)`
- `isAlbyOAuthCallbackPath()` returns `false` for every input, including `podverse-next://alby/callback`

No `expo-web-browser`, `expo-crypto`, or Secure Store import in the stub. Plan 51 already deletes `v4v.alby.tokens`, `v4v.alby.display`, and `v4v.alby.oauth_pending` on every cold start from `hydrateFromSecureStorage`.

`AlbyProviderScreen` stays. With the stub, a V4V build still shows `value-provider-alby-screen` and `value-provider-alby-connect`, because `isAlbyConfigured()` is true when the flag is on and the snapshot is null. The existing Maestro flow does not tap Connect. A tap does not start OAuth.

`valueProviders.ts` still returns the `alby` key. Do not change `ValueProviderKey`. Area H replaces that screen and stops using `listValueProviders`.

`EXPO_PUBLIC_MOBILE_V4V_ENABLED` stays the only switch. Do not add a second flag.

## Edits

Delete `albyHttp.ts`, `albyProtocol.ts`, `albySession.ts`, and their three test files. Replace `index.ts` with the stub. Add `index.test.ts`.

In `apps/mobile/src/config/env.ts`, remove `MobileAlbyConfig`, `getAlbyOAuthClientIdFromEnv`, `getAlbyOAuthAuthorizeUrlFromEnv`, `getAlbyApiBaseUrlFromEnv`, `getAlbyOAuthRedirectUriFromEnv`, and `getMobileAlbyConfigFromEnv`. In `apps/mobile/src/config/index.ts`, remove `alby` from `MobileConfig` and from `getMobileConfig()`.

`navigation/index.tsx` is large. Grep `isAlbyOAuthCallbackPath`. Change that import from `../v4v/alby/albyProtocol` to `../v4v/alby`. Do the same in `notificationStack.ts` (its import is `../v4v/alby/albyProtocol`). Keep the Alby screen, the Alby route, and plan 55's NWC route and `nwc/callback` consume.

In `apps/mobile/.env.example` and `apps/mobile/fdroid/build.env.example`, delete the Alby lines and their comments. Keep `EXPO_PUBLIC_NWC_RELAY_URL`. In `scripts/mobile/dev-e2e.sh`, delete the `EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID` export and its echo. Keep `EXPO_PUBLIC_MOBILE_V4V_ENABLED`.

In `apps/mobile/e2e/HOW-TO-RUN.md`, the `v4v-providers` sentence says the flow needs **Mobile E2E Metro** because that process sets `EXPO_PUBLIC_MOBILE_V4V_ENABLED`. Delete the placeholder Alby client id. Keep "Do not tap Connect."

Do not edit `apps/mobile/.env`. Do not edit `ValueProvidersScreen.tsx`, `AlbyProviderScreen.tsx`, `useBoostSheetSend.ts`, `albyBoostPaymentProvider.ts`, `mobileBoostFailureCopy.ts`, `valueProviders.ts`, `release-notes/5.6.0.md`, completed plans, or `.llm/plans/active/770-nwc-wallet/OPERATOR-REVIEW.md`. Do not edit `apps/mobile/fdroid/DRIFT.md`. Do not add a package.

## Env keys to remove

Remove these four, and no others:

- `EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID`
- `EXPO_PUBLIC_ALBY_OAUTH_AUTHORIZE_URL`
- `EXPO_PUBLIC_ALBY_API_BASE_URL`
- `EXPO_PUBLIC_ALBY_OAUTH_REDIRECT_URI`

After this plan, nothing reads them. A phone that still has them in a local `.env` is unaffected because the code no longer looks them up.

## Out of scope

The NWC connect screen (plan 55), the NWC secret (plan 51), payment (area I), and the More row (area H). No app spending cap. No stored budget.
