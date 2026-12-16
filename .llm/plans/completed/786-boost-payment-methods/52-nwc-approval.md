**Cursor model:** Opus 5.5 · **Reasoning:** high

# 52 — NWC approval

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Approve an NWC wallet without leaving the secret for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R2, R14, R15, R18, R19, R31, R33, R48, R71, R77, R84, R85, R89

## Runs after

51, 53

## Files

packages/v4v-btc-ln/src/nwcApproval.ts
packages/v4v-btc-ln/src/nwcApproval.test.ts
packages/v4v-btc-ln/src/nwcPaymentProvider.ts
packages/v4v-btc-ln/src/index.ts
apps/mobile/src/config/env.ts
apps/mobile/src/config/index.ts
apps/mobile/.env.example
apps/mobile/fdroid/build.env.example
apps/web/src/config/runtime-config.ts
apps/web/src/config/index.ts
apps/web/sidecar/src/server.ts
apps/web/sidecar/.env.example
apps/web/ENV.md
infra/k8s/base/web/source/web-sidecar.env
tools/web-perf/bundle-analyzer/src/env-config.ts
tools/web-perf/lighthouse/.env.web.example

## Tests

Unit tests in `nwcApproval.test.ts` with injected clock, random bytes, store, URL opener, and `verifyEvent`. No live relay. No API integration test. No Playwright spec. No operator command.

- A verified event with `p` and a matching `state` saves the connection and the opened wallet URL does not contain the app secret hex or `secret=`.
- A bad signature is ignored. A wrong `p` is ignored. A mismatched `state` is ignored. A verified event with `p` and no `state` tag is accepted.
- A delivered callback object is not an event. Calling `resume` without a passing event does not set `connected`.
- Advancing the clock past 180000 ms from `startedAtMs` sets `not_set_up` and `timed_out`.
- A second `connect()` during the first returns `{ outcome: 'in_flight' }` and does not open a second URL.
- `connectWithUri('nope')` returns `invalid` and the result JSON does not contain the input.
- The opened wallet URL and the Hub URL omit `max_amount` and `budget_renewal`. The Hub URL host is `my.albyhub.com` and the path is `/apps/new`.
- `openUrl` rejecting returns `unavailable` and leaves state `not_set_up`.
- `nwcReconnectReason('QUOTA_EXCEEDED')` is `budget_exhausted`. `nwcReconnectReason('OTHER')` is null.
- `createNwcPaymentProvider` returns null.

## Release scratchpad

none

## Controller

`createNwcController` in `nwcApproval.ts` returns plan 10's `BoostPaymentMethodAdapter` plus the extra members below. Paste and Alby Hub are not new method keys. `connect()` is the wallet link. A second call while one attempt is in flight resolves `{ outcome: 'in_flight' }` and starts nothing.

```ts
type NwcController = BoostPaymentMethodAdapter<BoostPaymentProvider> & {
  connectWithUri: (uri: string) => Promise<BoostPaymentConnectResult>;
  openAlbyHub: () => Promise<BoostPaymentConnectResult>;
  resume: () => Promise<void>;
  lastConnectFailure: () => NwcConnectFailure | null;
};

type NwcConnectFailure =
  | 'invalid'
  | 'timed_out'
  | 'unavailable'
  | 'failed'
  | 'encryption_unsupported';
```

Dependencies are injected: store (plan 51), clock, `randomBytes`, `openUrl`, `verifyEvent`, `subscribeInfoEvents`, `appName`, `relayUrl`, `allowInsecureRelay`, `returnTo` (`string | null`). The package does not import app config, `Linking`, or `window`.

`getState` uses `createBoostPaymentMethodStateStore` from plan 10. Until the first store read settles, state is `checking`. Then `not_set_up`, `connected`, or `needs_reconnect`. `getState` returns the same object until the state changes. No state, result, or error carries the secret, the connection string, or the app private key. `displayName` stays null. `address` is the stored `lud16` or null. `capabilities` come from the display cache.

`getPaymentProvider` calls `createNwcPaymentProvider`. That function returns `null` until area I replaces its body. Do not put a payment call in this plan.

`disconnect` deletes connection, pending, and display through plan 51's clear, drops the in-memory secret, sets `not_set_up`, and never rejects. Session end calls `disconnect`.

When the connection key cannot be read, state is `needs_reconnect` with reason `credential_unreadable`. Do not call `clearSession`.

## Approval link

Do not use `NWAClient.subscribe` and do not use `NWAClient.getConnectionUri`. The SDK URI omits `state`, and `subscribe` takes the first kind-13194 event for the app pubkey without checking a signature or a state tag.

On `connect()`:

1. If a connect is already in flight, return `{ outcome: 'in_flight' }`.
2. Set state to `connecting`. Generate a fresh app keypair and a fresh `state` of 32 bytes, hex-encoded lowercase (64 chars). The secret never leaves the device.
3. Persist the pending record (plan 51), then subscribe, then open the URL. Subscribing first means an approval that arrives immediately is not missed.
4. The URL is `nostr+walletauth://<app-pubkey>?relay=<encoded>&state=<state>&request_methods=pay_invoice%20pay_keysend%20get_balance%20get_info`. No `secret`. No `max_amount`. No `budget_renewal`. One relay, the resolved relay URL. Do not use a `nostr+walletauth+<walletname>://` suffix.
5. If `openUrl` rejects, delete the pending record, set `not_set_up`, and return `{ outcome: 'not_connected', reason: 'unavailable' }`. `lastConnectFailure()` is `unavailable`. Do not stay on `connecting`.

`openAlbyHub()` uses the same keypair, state, pending record, and subscription. The URL is:

`https://my.albyhub.com/apps/new?pubkey=<app-pubkey>&name=<encoded appName>&request_methods=<same four methods, encoded>&relay=<encoded>`

`https://nwc.getalby.com/apps/new` and `https://albyhub.com/apps/new` redirect to a marketing page and drop the path, so they are not the button target. Self-hosted hubs have no single URL; those listeners paste a connection string.

`return_to` is omitted when `returnTo` is null (the phone). Hub's `safeReturnToUrl` drops a custom scheme, so a `podverse-next://` return would not come back. The phone resumes when the app is foregrounded (plan 55 calls `resume`).

When `returnTo` is an `http://` or `https://` URL, append `nwc_state=<state>` and pass it as `return_to`. The query value is the state, not the secret. The pending record is already in `localStorage` before `openUrl`, because a same-tab navigation ends the in-memory subscription.

## Info event

`subscribeInfoEvents` filters kind `13194` and `#p` equal to the app pubkey. For each event, accept it only when all of these hold:

- `verifyEvent` is true
- `kind` is 13194
- `pubkey` matches `^[0-9a-fA-F]{64}$`
- a `p` tag equals the app pubkey
- if a `state` tag is present, it equals the state we generated
- if no `state` tag is present, still accept

Current Alby Hub publishes the `p` tag and does not publish `state`. Requiring `state` every time would reject Hub. A present state that does not match is rejected. The first event that passes wins. Ignore the rest.

A callback URL is not an event and cannot satisfy this check. `resume()` does not read a secret from a URL.

When the event passes, call `preferredNwcEncryption` (plan 53). If it returns null, delete pending, do not save a connection, set `not_set_up`, and set `lastConnectFailure()` to `encryption_unsupported`. The connect result is `{ outcome: 'not_connected', reason: 'failed' }`.

If the event has one or more `relay` tags that pass plan 50's relay rules, those are the relays to save. Otherwise keep the relay from the approval link.

Then construct `new NWCClient({ relayUrls, walletPubkey: event.pubkey, secret: appSecret })` from `@getalby/sdk/nwc`. Import only that path. Do not import the package root, `./webln`, or `./oauth`. Call `getInfo()`. Map `lud16` to the address or null. Map methods: `pay_invoice` adds capability `invoice`, `pay_keysend` adds `keysend`. If neither pay method is present, do not stay `connected`. Set `needs_reconnect` with reason `permission_denied` and do not keep the secret. If at least one pay method is present, save the connection and the display cache, delete pending, set `connected`, and return `{ outcome: 'connected' }`. A failed `getBalance` leaves `balanceSats` null and still counts as connected when a pay method exists. Floor millisatoshis to whole sats. Do not put the pubkey in `displayName`.

## Timeout and resume

`NWC_APPROVAL_TIMEOUT_MS` is `180000`. The SDK's 10 second info wait is too short for a person approving on a phone. Measure from `startedAtMs` on the pending record, using the injected clock, not from a callback.

On timeout: delete pending, set `not_set_up`, result `{ outcome: 'not_connected', reason: 'timed_out' }`.

`resume()` loads the pending record. If it is missing, it returns. If `now - startedAtMs` is past the timeout, it times out. Otherwise it subscribes again and keeps the original deadline. A callback does not reset the deadline and does not finish the connection.

## Paste

`connectWithUri` returns `in_flight` when a connect is running. Otherwise it parses with `parseNwcConnectionString` and `allowInsecureRelay`. Invalid input stays `not_set_up`, returns `{ outcome: 'not_connected', reason: 'invalid' }`, and `lastConnectFailure()` is `invalid`. The failure object does not contain the input.

A valid paste stores the fields only after `getInfo()` and the encryption check succeed, using the same capability rules as the info event. The pasted relays are the relays. There is no pending app keypair.

## Reconnect reasons

Export `nwcReconnectReason(code: string): BoostPaymentReconnectReason | null` for area I. The payment provider calls it when a later wallet call fails. This plan applies it when `getInfo` fails with one of these codes during a refresh of a saved connection:

| Wallet code | Reason |
| --- | --- |
| `UNAUTHORIZED`, `NOT_FOUND` | `revoked` |
| `QUOTA_EXCEEDED`, `RATE_LIMITED` | `budget_exhausted` |
| `EXPIRED` | `expired` |
| `RESTRICTED` | `permission_denied` |

Any other code returns null. The connection stays `connected` and the pay attempt fails as a payment failure (area I). Do not add a branch in `sendManualBoost`.

## Relay override

`NWC_DEFAULT_RELAY_URL` is `wss://relay.getalby.com/v1` (plan 50). A pasted connection string carries its own relays and ignores this override.

Phone: `getNwcRelayUrlFromEnv()` in `apps/mobile/src/config/env.ts` reads `EXPO_PUBLIC_NWC_RELAY_URL` and passes it to `parseNwcRelayOverride`. `allowInsecureRelay` is `getMobileNodeEnvFromEnv() !== 'production'`. `getMobileConfig()` exposes the result. Document the empty key in `apps/mobile/.env.example` and `apps/mobile/fdroid/build.env.example`. Do not add it to `eas.json`.

Website: the same parser. Empty or invalid falls back to the default and does not fail startup. A valid `wss://` override is used in production. `ws://` is accepted only when `NODE_ENV !== 'production'`. Wire the key through the same runtime-config path as `NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT`, except this value is a URL with a code fallback and production does not ignore it.

The approval link and the Hub URL use this one relay.

In `packages/v4v-btc-ln/src/index.ts`, keep `export * from './bolt11Invoice.js';` and plan 50's `export * from './nwcConnectionString.js';`. Add:

```ts
export * from './nwcApproval.js';
export * from './nwcPaymentProvider.js';
```

`createNwcPaymentProvider` in `nwcPaymentProvider.ts` returns `null`. Area I replaces that function body and keeps the export name.

Do not edit `apps/mobile/.env` or `apps/web/sidecar/.env`. Do not edit `payments.ts`. Do not add a second Value-for-Value flag.

On the website, add `NEXT_PUBLIC_NWC_RELAY_URL` beside `NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` in the runtime-config key union and key list. `getCategory` in `apps/web/sidecar/src/server.ts` gets `NEXT_PUBLIC_NWC_RELAY_URL: 'Lightning'`. The optional allowlist gets the same key. `config.public.nwcRelayUrl` is the resolved URL, next to `localBoostSkipPayment`. `ENV.md` says unset uses `wss://relay.getalby.com/v1` and production does not ignore a valid `wss://` override. `web-sidecar.env`, `apps/web/sidecar/.env.example`, `tools/web-perf/bundle-analyzer/src/env-config.ts`, and `tools/web-perf/lighthouse/.env.web.example` set the key to empty. `runtime-config-store.test.ts` builds its fixture from the key list, so it needs no hand-written key.

## Out of scope

The connect screen (plan 55), redaction wiring (plan 54), Alby file deletion (plan 56), and the payment provider body (area I). No app maximum. No stored budget. The invoice check stays inside `sendLnaddressPayment` (plan 20).
