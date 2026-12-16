**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 60 — WebLN payment-method adapter

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R14, R15, R17, R18, R31, R33, R71

## Runs after

10

## Files

apps/web/src/utils/value/webln.ts
apps/web/src/utils/value/webln.test.ts

## Tests

Unit tests in `apps/web/src/utils/value/webln.test.ts` (Vitest, jsdom, the app's existing config). Behavior only. No API integration test, no Playwright spec, and no Maestro flow. This plan does not change a page. The boost form still calls `ensureWeblnEnabled` until area J. WebLN stays off mobile, so there is no phone flow.

Cover these cases, each on a fresh adapter from `createWeblnPaymentMethodAdapter`:

- Before subscribe, `getState()` is `BOOST_PAYMENT_STATE_CHECKING` (same reference).
- No `window.webln`, or a value that fails the existing provider guard: after subscribe and a flush, state is `BOOST_PAYMENT_STATE_NOT_SET_UP`. `connect()` resolves `{ outcome: 'not_connected', reason: 'unavailable' }` and does not reject. `enable` is not called. `getPaymentProvider()` resolves null.
- `isEnabled` resolves `true`, `getInfo` returns a node alias and `methods: ['sendPayment', 'keysend', 'getBalance']`, `getBalance` returns `{ balance: 10.9 }`, and `keysend` is a function. State becomes `connected` with `displayName` `'Node'`, capabilities `['invoice', 'keysend']`, `balance` `{ amount: 10, unit: 'sat' }`, `address` null. The probe does not call `enable`.
- From the initial `checking` state, `isEnabled` resolves `false`, or the provider has no `isEnabled` function: state is `not_set_up`. The probe does not call `enable`.
- After `connect` succeeds on a provider with no `isEnabled` function, firing `accountChanged` leaves `connected` and does not call `enable`.
- `isEnabled` resolves `true`, then a later probe (the `accountChanged` listener the fake `on` captured) sees `isEnabled` resolve `false`: state is `needs_reconnect` with `reason` `'permission_denied'`.
- `connect` while `enable` is still pending: a second `connect()` resolves `{ outcome: 'in_flight' }` and does not call `enable` again. When `enable` resolves, the first call resolves `{ outcome: 'connected' }`.
- `enable` rejects with message `User rejected`: `connect` resolves `{ outcome: 'not_connected', reason: 'cancelled' }`, state is `needs_reconnect` / `permission_denied`, and the promise does not reject.
- `enable` rejects with message `nope`: `connect` resolves `{ outcome: 'not_connected', reason: 'failed' }`, state is `{ status: 'error', code: 'unknown' }`.
- Disconnect while `enable` is still pending: that `connect` resolves `{ outcome: 'not_connected', reason: 'cancelled' }`, state is `not_set_up`, and resolving `enable` afterwards does not move the state to `connected`.
- A probe already waiting on `isEnabled` must not overwrite a `connect` that finished first. After `connect` reaches `connected`, resolving the old `isEnabled` to `false` leaves `connected`.
- `disconnect()` from `connected` resolves, calls `off('accountChanged', listener)` with the same listener `on` received, and leaves `not_set_up`. Firing that listener afterwards does not call `isEnabled`.
- `getPaymentProvider()` while `not_set_up` resolves null and does not call `enable`. While `connected`, it calls `enable` once and returns a provider whose `payInvoice` calls `sendPayment` with the invoice string, and whose `keysend` calls `keysend` with `amount` equal to `amountSats` and the same `customRecords`. `enable` rejecting with `User rejected` resolves null and sets `needs_reconnect` / `permission_denied`.
- `getBalance` returning `{ balance: 3, currency: 'EUR' }`, or `{ balance: -1 }`, leaves `balance` null and still `connected`. `getInfo` throwing still leaves `connected` with `displayName` null.
- A provider with no `keysend` function, and a provider whose `methods` are `['sendPayment']` even when `keysend` is a function, are `connected` with capabilities `['invoice']` only. `createWeblnBoostPaymentProvider(...).keysend(...)` rejects with `Error` message `WebLN keysend is not available.` when `keysend` is not a function.
- `ensureWeblnEnabled` still resolves null when no provider is present, still returns the provider after `enable` resolves, and still rejects when `enable` rejects. It does not change the adapter store.

Do not subscribe to the exported `weblnPaymentMethodAdapter` in tests. One assertion may read its `getState()` and expect `BOOST_PAYMENT_STATE_CHECKING`. Clear `window.webln` in `afterEach`. Flush the probe with `vi.waitFor`, not a fixed sleep. Do not use `it.concurrent`.

## Release scratchpad

none

## What this change does

`apps/web/src/utils/value/webln.ts` gains the website WebLN adapter from plan 10. WebLN is a browser extension (`window.webln`). It stays in this file only (R17, R71). Do not add a mobile module, a mobile import, a catalog key, a dependency, or a React import.

The boost hook keeps working. Do not edit `apps/web/src/components/Boost/hooks/useBoostPayments.ts`. That hook calls `ensureWeblnEnabled` and `createWeblnBoostPaymentProvider` inside `sendPayments`. Those two functions, plus `getWeblnProvider` and `supportsWeblnKeysend`, keep their current signatures and behavior, and they do not read or write the adapter store.

Sign-in and the Value for Value agreement stay outside this file (plans 30, 41, and 45). Do not import them. Do not read account state. Area J calls those gates before `connect` and before `getPaymentProvider`. `#787` surfaces stay untouched (R31). Do not edit `@podverse/v4v-helpers` (R33).

## Imports

From `@podverse/v4v-helpers`:

- `createBoostPaymentMethodStateStore`
- `getBoostPaymentMethod`
- `BOOST_PAYMENT_STATE_CHECKING`
- `BOOST_PAYMENT_STATE_NOT_SET_UP`
- `BOOST_PAYMENT_STATE_CONNECTING`
- types `BoostPaymentMethodAdapter`, `BoostPaymentMethodState`, `BoostPaymentConnectResult`, `BoostPaymentBalance`, `BoostPaymentCapability`

From `@podverse/v4v-btc-ln`: keep the existing type import of `BoostKeysendPayment` and `BoostPaymentProvider`.

Web reads `@podverse/v4v-helpers` from that package's `dist`. Plan 10 builds it. If the new symbols are missing, run `npm run build -w packages/v4v-helpers` and do not edit that package.

The adapter type is `BoostPaymentMethodAdapter<BoostPaymentProvider>`. Do not add a type assertion to force the key generic. `getBoostPaymentMethod('webln')` must return a descriptor whose `key` is `'webln'`. If it returns null or any other key, throw `new Error('WebLN payment method is missing from the registry.')` from the factory. That throw is a setup failure, not a `connect` result.

`Window.webln` stays `unknown`. Keep `getRecordValue` as the only read of an unknown object. Do not add another assertion. New parsers use `getRecordValue` and `typeof`.

## Public surface

```ts
export const createWeblnPaymentMethodAdapter = (): BoostPaymentMethodAdapter<BoostPaymentProvider>;

/** The one adapter the website uses. Do not construct a second one in app code. */
export const weblnPaymentMethodAdapter: BoostPaymentMethodAdapter<BoostPaymentProvider>;
```

`weblnPaymentMethodAdapter` is `createWeblnPaymentMethodAdapter()` at module scope. Construction does not read `window` and does not call `enable`. The store's initial state is the constant `BOOST_PAYMENT_STATE_CHECKING`.

No extra members. WebLN's only connect action is `enable`. There is no paste path and no Alby Hub path.

## Provider guard

Keep `isWeblnProvider`: `enable` and `sendPayment` are functions, and `keysend` is either absent or a function. A value that fails this guard is treated as no provider.

Optional methods are not part of the guard. When they are present and are functions, the adapter uses them. When they are absent or not functions, the adapter treats them as missing. Do not reject the provider for a bad optional field.

```ts
type WeblnProvider = {
  enable: () => Promise<void>;
  sendPayment: (invoice: string) => Promise<unknown>;
  keysend?: (options: { destination: string; amount: number; customRecords?: Record<string, string> }) => Promise<unknown>;
  isEnabled?: () => Promise<boolean>;
  getInfo?: () => Promise<unknown>;
  getBalance?: () => Promise<unknown>;
  on?: (eventName: string, listener: () => void) => void;
  off?: (eventName: string, listener: () => void) => void;
};
```

`supportsWeblnKeysend` stays `typeof provider.keysend === 'function'`. The adapter's capability rule is separate and does not call that function.

## State writes

Use `createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING)`.

Write `not_set_up` and `connecting` only as `BOOST_PAYMENT_STATE_NOT_SET_UP` and `BOOST_PAYMENT_STATE_CONNECTING`.

`connected` uses one of two frozen capability arrays, compared by reference: `['invoice']` and `['invoice', 'keysend']`. `invoice` is always included. `address` is always null. WebLN `getInfo` has no Lightning Address, and the node pubkey is not a display name or an address.

Skip `setState` when the next value is the same reference, or when the current state is already `connected` with the same `displayName`, the same capability array, the same balance (`null` or the same `amount` and `unit`), and `address` null. Skip a `needs_reconnect` write when the current reason is already `permission_denied`. Skip an `error` write when the current code is already the same.

A generation counter starts at 0. `connect` and `disconnect` increment it before they change state. A probe captures the counter when it starts and, before every write, does nothing when the counter has moved, when a connect is in flight, or when disconnect has suppressed this document. Overlapping probes are allowed. Do not drop an `accountChanged` probe because another probe is already running. An older probe's write does nothing once the counter has moved.

## Probe

The first `subscribe` schedules one probe with `queueMicrotask`. Further subscribers do not schedule another. The probe also runs from the `accountChanged` listener and from `getPaymentProvider` when the state is still `checking`.

The probe never calls `enable`. `enable` opens the browser permission prompt. The WebLN guide's `enable` page uses optional `isEnabled()` for the check that does not open that prompt.

When `typeof window === 'undefined'`, the probe leaves `checking`.

Otherwise:

| What the probe sees | Current status at the write | Next state |
| --- | --- | --- |
| No provider | any idle status | `not_set_up` |
| No `isEnabled` function | `connected` or `needs_reconnect` | leave that state; do not call `enable` |
| No `isEnabled` function | any other idle status | `not_set_up` |
| `isEnabled` resolves anything other than `true` | `connected` or `needs_reconnect` | `needs_reconnect`, reason `permission_denied` |
| `isEnabled` resolves anything other than `true` | any other idle status | `not_set_up` |
| `isEnabled` throws | any idle status | `error`, code `unknown` |
| `isEnabled` resolves `true` | any idle status | `connected`, after the read below |

Idle means a connect is not in flight and this document is not suppressed. A locked wallet and a site that was never allowed both make `isEnabled` resolve `false`. The first look is `not_set_up` (Set up). After this page has been `connected`, the same `false` is `permission_denied` (Reconnect). That is WebLN's "log in again" case (R14, R15).

When `isEnabled` resolves `true`, read the connection. Do not call `enable`.

- `displayName` is `getInfo().node.alias` trimmed, when that value is a non-empty string. Otherwise null. Ignore the pubkey.
- `methods` is the string items of `getInfo().methods` when that value is an array, including an empty array. When `getInfo` is missing, throws, or `methods` is not an array, the list is unknown (`null`), not empty.
- Keysend capability when `typeof keysend === 'function'` and the list is unknown or includes `'keysend'`. An explicit list that omits `'keysend'` means invoice only, even if the function exists.
- Call `getBalance` only when it is a function and the list is unknown or includes `'getBalance'`. A throw, a non-finite amount, a negative amount, or a `currency` other than missing or exactly `'sats'` becomes `balance: null`. Otherwise `balance` is `{ amount: Math.floor(amount), unit: 'sat' }`. Do not report EUR or USD as sats.
- Then write `connected`. A `getInfo` or `getBalance` failure does not become `error` when `isEnabled` already resolved `true`. The listener can still pay.

## accountChanged

After a probe or a `connect` that still has a provider, if `on` is a function and this adapter is not already listening on that same provider, call `off` on the previous provider when `off` is a function, then `on('accountChanged', listener)`. The event name is exactly `accountChanged`. The listener runs the probe. If `on` throws, skip the subscription. `disconnect` calls `off` with the same listener when `off` is a function, then drops the listener. Ignore a throw from `off`.

## connect

`connect` never rejects.

1. If a connect is already in flight, resolve `{ outcome: 'in_flight' }` and do not call `enable`.
2. Increment the generation, clear the suppress flag, set the in-flight flag, and `setState(BOOST_PAYMENT_STATE_CONNECTING)`.
3. Read the provider. If there is none, `setState(BOOST_PAYMENT_STATE_NOT_SET_UP)` and resolve `{ outcome: 'not_connected', reason: 'unavailable' }`.
4. `await enable()`. If this document was suppressed while that call was in flight, ignore the enable result, `setState(BOOST_PAYMENT_STATE_NOT_SET_UP)`, and resolve `{ outcome: 'not_connected', reason: 'cancelled' }`. A throw does not win over suppress. Otherwise classify a throw with the table below.
5. On success, run the same connected read as the probe, attach `accountChanged`, and resolve `{ outcome: 'connected' }`. If suppress flipped during the read, the result is the cancelled result in step 4 instead.
6. A throw from that connected read resolves `{ outcome: 'not_connected', reason: 'failed' }` and `{ status: 'error', code: 'unknown' }`. Enable throws are only the table in step 4, whose last row is the same failed result.
7. The in-flight flag clears in `finally`, including the early return in step 3.

Enable failures:

| Text | Connect result | State |
| --- | --- | --- |
| code `ERR_CANCELED`, message `canceled`, message `Request aborted`, or the code or message containing `rejected`, `declined`, `denied`, or `cancel` (case-insensitive) | `not_connected` / `cancelled` | `needs_reconnect` / `permission_denied` |
| code or message containing `timeout` or `timed out` (case-insensitive), and not a cancelled match | `not_connected` / `timed_out` | `error` / `timed_out` |
| anything else | `not_connected` / `failed` | `error` / `unknown` |

Read `code` and `message` with `getRecordValue`. A thrown string is the message. Check the cancelled row before the timeout row.

WebLN has no Podverse-held secret, no expiry, and no app budget (the wallet keeps the budget). Do not use reconnect reasons `revoked`, `expired`, `budget_exhausted`, or `credential_unreadable`. Do not use error code `unreachable`. Do not copy the failure text into the state.

Calling `connect` while already `connected` is allowed. It calls `enable` again and refreshes the connected read. The form hides Set up while `connected`. The settings page may still call `connect`.

## disconnect

`disconnect` never rejects. It is safe in every state, including `checking` and mid-connect.

WebLN's site permission lives in the browser extension. This function cannot revoke it, and it writes nothing to `localStorage`, `sessionStorage`, cookies, logs, or the network. It sets an in-memory suppress flag, detaches `accountChanged`, increments the generation, and `setState(BOOST_PAYMENT_STATE_NOT_SET_UP)`. While the flag is set, the probe does not call `isEnabled` and does not leave `not_set_up`. The next `connect` clears the flag. The next document load constructs a new adapter, so a later page may show `connected` again when `isEnabled` resolves `true`. That permission is the browser's, not the Podverse account's.

## getPaymentProvider

Resolves null, and does not throw, when the method cannot pay. It does not call `enable` unless the state is already `connected`.

1. If suppressed, resolve null.
2. If the state is `checking`, await one probe, then continue.
3. If the state is not `connected`, resolve null. Do not call `enable`. Submit must not open the permission prompt.
4. If the provider is gone, `setState(BOOST_PAYMENT_STATE_NOT_SET_UP)` and resolve null.
5. `await enable()`. If suppress flipped during that call, leave `not_set_up` and resolve null. On throw, use the enable-failure table above (same state writes) and resolve null. Suppress wins over that table.
6. Resolve `createWeblnBoostPaymentProvider(provider)`.

`createWeblnBoostPaymentProvider` stays as it is. `payInvoice` awaits `sendPayment` and ignores the preimage. `keysend` throws `new Error('WebLN keysend is not available.')` when `keysend` is not a function, and otherwise awaits `keysend` with `destination`, `amount: payment.amountSats`, and `customRecords`. Payment failures propagate. Do not turn them into connection state. The invoice amount check stays in `sendLnaddressPayment` (plan 20), not here.

## Callers

Areas E, G, and J import `weblnPaymentMethodAdapter` from `apps/web/src/utils/value/webln.ts`. They do not call `createWeblnPaymentMethodAdapter`. They do not edit this file.

Area J subscribes with `useSyncExternalStore(weblnPaymentMethodAdapter.subscribe, weblnPaymentMethodAdapter.getState, () => BOOST_PAYMENT_STATE_CHECKING)`. The server snapshot is that constant, which is also the store's initial reference, so the first client render matches. Set up and Reconnect both call `connect()`. Pay calls `getPaymentProvider()` only when the display mapping says `canPay`, after the login gate and `isValueForValueAgreementAllowed` (area J skips both when `boostPaymentScope === 'app_only'`). There is no WebLN chip on mobile.

Area G lists this method on the website Value for Value settings page. Set up and Reconnect call `connect()`. Disconnect calls `disconnect()`. There is no WebLN paste field.

Website sign-out, session expiry, and account switch call `weblnPaymentMethodAdapter.disconnect()`. Area E owns that call site. There is no WebLN secret to delete. This plan does not edit the sign-out files.

Area L already has the key name from plan 10: `value.payment_methods.webln.label` = `WebLN`. This plan adds no other catalog key and no user-facing sentence.

## Verification

From the repo root, after plan 10 has built `@podverse/v4v-helpers`:

```bash
npm run build -w packages/v4v-helpers
npm run test -w apps/web -- src/utils/value/webln.test.ts
npm run type-check -w apps/web
npm run lint -w apps/web
```
