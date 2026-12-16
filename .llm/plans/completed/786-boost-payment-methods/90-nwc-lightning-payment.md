**Cursor model:** Opus 5.5 · **Reasoning:** high

# 90 — NWC Lightning payment

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Pay a Lightning boost through NWC for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue. Both issues are open.

## Rows

R2, R14, R15, R18, R19, R31, R33, R50, R84, R86, R92, R94

R2: this is the pay half of Nostr Wallet Connect. Connect, storage, and the secret stay in plans 50–56.

R14 and R15: a wallet refusal uses `nwcReconnectReason` from plan 52. A wallet that never offered keysend still pays Lightning Address recipients. This plan does not choose NIP-44 versus NIP-04. `NWCClient` does that, the same way plan 53 left it.

R18: this prompt stays Opus 5.5 · high. The request's model routing locks NWC payment mapping there because it is money and a credential.

R19: the invoice check (required item 1 in `00-SECURITY-AND-STORES.md`) stays inside `sendLnaddressPayment`. This plan does not decode an invoice and does not pay one that function refused. Required item 7: this provider does not pay unless `sendManualBoost` calls it, and an overlapping call does not pay. The secret is not sent to the Podverse API, a log of ours, or MetaBoost.

R31 and R33: do not edit `evaluateFeatureAccess`, `FEATURE_REQUIRED_TIER`, subscribe, follows, queue, history, Add by RSS, playback position, or renewal reminder timing. Do not look for #787. This plan does not change when that work lands.

R50: no timer, no notification subscription, and no payment except `payInvoice` and `keysend` on the provider `sendManualBoost` is already holding. An overlapping call throws and does not call the wallet.

R84: do not send `max_amount` or `budget_renewal`. Do not pass `amount` on `pay_invoice`. Do not store a budget. `QUOTA_EXCEEDED` and `RATE_LIMITED` are the wallet's limit, mapped by `nwcReconnectReason`.

R86: a connected wallet whose capabilities omit `keysend` is allowed. Node recipients fail. Lightning Address recipients still pay. The warning catalog key is below. Do not edit catalog files.

R92: invoice recipients stay on `pay_invoice` through `sendLnaddressPayment`. Node recipients stay on `pay_keysend` through `sendKeysendPayment`, and the bLIP-10 record `sendManualBoost` already builds is the TLV value. Splits, order, the MetaBoost post, and the skip switch stay where they are.

R94: do not edit `sendManualBoost.ts`. Do not add a branch for a later rail.

## Runs after

10, 20, 52

Plan 52 already runs after 51 and 53, so the stored connection shape, `nwcReconnectReason`, the `createNwcPaymentProvider` stub, and the `@getalby/sdk` dependency exist before this change.

## Files

packages/v4v-btc-ln/src/nwcKeysendTlv.ts
packages/v4v-btc-ln/src/nwcKeysendTlv.test.ts
packages/v4v-btc-ln/src/nwcPaymentProvider.ts
packages/v4v-btc-ln/src/nwcPaymentProvider.test.ts
packages/v4v-btc-ln/src/nwcApproval.ts
packages/v4v-btc-ln/src/nwcApproval.test.ts

`nwcPaymentProvider.ts` is the stub plan 52 added. Replace `createNwcPaymentProvider`. Keep the export name.

`nwcApproval.ts` changes only `getPaymentProvider`, so it passes the in-memory connection and the failure callback. Do not rewrite approval, paste, the relay, or encryption.

`nwcApproval.test.ts` changes only the case that calls `createNwcPaymentProvider` with no arguments and expects null. That call no longer exists. Delete that case. The null cases move to `nwcPaymentProvider.test.ts`. Leave the other approval cases as plan 52 wrote them.

Do not add a line to `packages/v4v-btc-ln/src/index.ts`. Plan 52 already exports `./nwcPaymentProvider.js`. Keep every export that is already there, including `export * from './bolt11Invoice.js';`, the connection-string export, the encryption export, and `export * from './nwcApproval.js';`. Do not export the TLV module. It is used only by the provider.

Do not edit `payments.ts`, `bolt11Invoice.ts`, `sendManualBoost.ts`, `blip10.ts`, `boostPaymentProvider.ts`, `package.json`, `apps/mobile/package.json`, `apps/mobile/fdroid/DRIFT.md`, catalogs, boost form hooks, `albyBoostPaymentProvider.ts`, secret storage, or connect screens.

Named exports only. Relative imports use the `.js` specifier. No `as`. Narrow wallet errors with `instanceof Nip47WalletError`.

## Tests

Unit tests in this package. Vitest include is `src/**/*.test.ts`, `environment: 'node'`. Inject the client. No live relay. No API integration test, no Playwright spec, and no Maestro flow. No screen changes. Areas J and K render the warning and pass this provider into `sendManualBoost`.

`nwcKeysendTlv.test.ts`:

- `undefined` and `{}` return `{ ok: true, records: [] }`.
- `'7629169'` with value `{"action":"boost"}` is one record, type `7629169`, value the lowercase hex of that UTF-8 JSON.
- `'hi'` is `6869`. `'é'` is `c3a9`. A non-ASCII value is UTF-8, not UTF-16 code units.
- Two keys keep `Object.entries` order.
- `'7629169abc'`, `'08'`, `'-1'`, `''`, and a key whose integer is not a safe integer return `{ ok: false }`.
- `'0'` is type `0`.

`nwcPaymentProvider.test.ts`. The secret fixture is 64 hex `a`. The wallet pubkey fixture is 64 hex `b`. Relays are `['wss://relay.example/v1']`. Neither hex appears in a thrown `Error` message, in the object passed to `onWalletFailure`, or in a `console` call this module makes. The SDK may log on its own. This module does not call `console`.

- A secret that is not 64 hex, an empty relay list, or capabilities `[]` returns null and does not call `createClient`.
- Capabilities `['invoice']`: `payInvoice('lnbc1example')` calls `payInvoice` once with exactly `{ invoice: 'lnbc1example' }` and no `amount`. `keysend` rejects with `NWC keysend is not available.` and does not call `payKeysend`.
- Capabilities `['keysend']`: `payInvoice` rejects with `The wallet could not complete this payment.` and does not call the client. `keysend` of `{ destination: '02abc', amountSats: 3, customRecords: { '7629169': 'thanks' } }` calls `payKeysend` once with `amount` `3000`, `pubkey` `'02abc'`, and `tlv_records` `[{ type: 7629169, value: '7468616e6b73' }]`. The request has no `preimage`.
- `amountSats` of `0`, `1.5`, or `Number.MAX_SAFE_INTEGER` rejects with `The wallet could not complete this payment.` and does not call `payKeysend`.
- A TLV key `'nope'` does the same.
- `payInvoice` that does not settle yet: a second `payInvoice` or `keysend` rejects with `The wallet could not complete this payment.` and does not call the client again. After the first settles, a later call may pay.
- `createClient`'s client `close` runs after success and after a thrown wallet error.
- `new Nip47WalletError` with code `QUOTA_EXCEEDED` and a message that is the fixture `nostr+walletconnect://` string: `onWalletFailure` is called with `'QUOTA_EXCEEDED'` and no other argument, the thrown message is `The wallet spending limit was reached.`, and a following `payInvoice` throws that same message without calling `createClient` again.
- The same latch for `UNAUTHORIZED` (`The wallet refused this connection.`), `EXPIRED` (`The wallet connection expired.`), and `RESTRICTED` (`The wallet did not allow this payment.`). `NOT_FOUND` uses the refused-connection sentence. `RATE_LIMITED` uses the spending-limit sentence. Those codes are the ones `nwcReconnectReason` maps. The test passes a callback that returns that reason. It does not import the approval module.
- `new Nip47WalletError('nope', 'PAYMENT_FAILED')`: the callback is called with `'PAYMENT_FAILED'`, the thrown message is `The wallet could not complete this payment.`, state is not latched, and a second `payInvoice` calls the client again.
- A thrown `Error` that is not `Nip47WalletError` does not call the callback.
- `close` throwing does not replace the payment error.

No test imports `checkBolt11InvoicePayable`. This provider does not decide invoice amount or expiry.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Do not edit `release-notes/scratchpad/README.md`. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## NWC Lightning payment

- Surfaces: web, mobile
- Change: A connected NWC wallet pays a boost on the existing Lightning path. Lightning Address recipients are paid with the invoice the amount check already accepted. Node recipients are paid with keysend, including the boost record. A wallet that cannot keysend still pays Lightning Address recipients, and node recipients fail. The wallet's own spending limit applies.
- Who notices: a listener who boosts with NWC.
- Operator steps: none
```

## Where paying starts

`sendManualBoost` in `packages/v4v-btc-ln/src/sendManualBoost.ts` already walks recipients. `lnaddress_invoice` calls `sendLnaddressPayment`. `node_keysend` calls `sendKeysendPayment` with `buildNodeKeysendCustomRecords`, which puts the bLIP-10 JSON on TLV type `7629169` (`BLIP10_TLV_RECORD_KEY` in `blip10.ts`) and the recipient custom key when the feed has one. A thrown `Error` becomes `{ type: 'failed', id, error }` and the loop continues.

`sendLnaddressPayment` in `payments.ts` calls `provider.payInvoice` only after plan 20's `checkBolt11InvoicePayable`. A mismatch, an expiry, or an unreadable invoice throws one of these and never reaches the provider:

- `Lightning invoice could not be read.`
- `Lightning invoice amount does not match the payment.`
- `Lightning invoice has expired.`

`sendKeysendPayment` forwards `destination`, `amountSats`, and `customRecords` to `provider.keysend`. WebLN's provider passes those strings through. NWC's `pay_keysend` does not. `@getalby/sdk` 9.0.0 `Nip47PayKeysendRequest` is `{ amount: number /* msat */, pubkey: string, preimage?: string, tlv_records?: { type: number, value: string }[] }`. Its WebLN mapper multiplies sats by 1000 and hex-encodes each record with UTF-8. Copy that mapping here. Import `NWCClient` and `Nip47WalletError` from `@getalby/sdk/nwc` only. Do not import the package root, `@getalby/sdk/webln`, or `@getalby/sdk/oauth`.

`createAlbyBoostPaymentProvider` in `apps/mobile/src/lib/boost/albyBoostPaymentProvider.ts` is the shape being replaced: `payInvoice` pays one invoice, `keysend` sends one payment and throws when the result is a failure. Do not edit that file. Area K stops passing it to `sendManualBoost`.

The local skip switch returns before `sendManualBoost`. It never reaches this provider. Leave it.

## TLV mapping

`nwcKeysendTlv.ts` exports one function:

```ts
export type NwcTlvRecord = { type: number; value: string };

export type NwcKeysendTlvResult =
  | { ok: true; records: NwcTlvRecord[] }
  | { ok: false };

export const nwcKeysendTlvRecords = (
  customRecords: Record<string, string> | undefined
): NwcKeysendTlvResult
```

`undefined` or an empty object is `{ ok: true, records: [] }`. Otherwise walk `Object.entries` in order. A key must be `^[0-9]+$`, `Number(key)` must be a safe integer `>= 0`, and `String(Number(key))` must equal the key, so `'08'` is refused and `'7629169'` stays `7629169`. Any other key returns `{ ok: false }` and no partial list. The value is lowercase hex of `new TextEncoder().encode(value)`, two digits per byte, no `0x` prefix. An empty string is an empty hex string and is still a record.

Do not add the keysend preimage TLV (`5482373484`). The wallet sets that. Do not put the connection secret into a record.

## Provider

Replace the stub with:

```ts
export type NwcPayClient = {
  payInvoice: (request: { invoice: string }) => Promise<unknown>;
  payKeysend: (request: {
    amount: number;
    pubkey: string;
    tlv_records: { type: number; value: string }[];
  }) => Promise<unknown>;
  close: () => void;
};

export type NwcPaymentConnection = {
  walletPubkey: string;
  secret: string;
  relays: readonly string[];
  capabilities: readonly BoostPaymentCapability[];
};

export const createNwcPaymentProvider = (
  connection: NwcPaymentConnection,
  onWalletFailure: (code: string) => BoostPaymentReconnectReason | null,
  createClient?: (options: {
    relayUrls: string[];
    walletPubkey: string;
    secret: string;
  }) => NwcPayClient
): BoostPaymentProvider | null
```

`BoostPaymentCapability` and `BoostPaymentReconnectReason` come from `@podverse/v4v-helpers`. The default `createClient` returns `new NWCClient({ relayUrls, walletPubkey, secret })`. `NWCClient.close` exists and returns the pool close. Adapt that return so `NwcPayClient.close` is `() => void` (call it, do not await a promise the interface does not have; if `close` returns a promise, void it).

Return null, and do not call `createClient`, when `walletPubkey` or `secret` fails `/^[0-9a-fA-F]{64}$/`, when `relays` is empty, or when `capabilities` includes neither `'invoice'` nor `'keysend'`. Do not throw. The null result carries no secret.

The returned provider holds three pieces of run state: an in-flight flag, and a latched message that starts unset. Both methods share them.

Thrown messages, exact text, including the period:

| Situation | Message |
| --- | --- |
| Keysend called and `'keysend'` is not in `capabilities` | `NWC keysend is not available.` |
| `nwcReconnectReason` would return `revoked` (`UNAUTHORIZED`, `NOT_FOUND`) | `The wallet refused this connection.` |
| `budget_exhausted` (`QUOTA_EXCEEDED`, `RATE_LIMITED`) | `The wallet spending limit was reached.` |
| `expired` (`EXPIRED`) | `The wallet connection expired.` |
| `permission_denied` (`RESTRICTED`) | `The wallet did not allow this payment.` |
| Anything else that fails | `The wallet could not complete this payment.` |

These stay English `Error` messages, the same as the invoice refusals. Do not add catalog keys for them. Do not copy `error.message`, the invoice, the destination, an amount, or the secret into the message.

`onWalletFailure` is called only for `Nip47WalletError`, with `error.code` and nothing else. The provider latches when the callback returns a non-null reason. The callback is what sets `needs_reconnect` on the controller. A null return leaves the connection `connected`, and the next recipient may pay. A latched provider rejects every later `payInvoice` and `keysend` with the latched message and does not call `createClient`.

`payInvoice`:

1. If latched, throw the latched message.
2. If `'invoice'` is missing, throw the generic message. Do not call the client.
3. If a pay is already in flight, throw the generic message. Do not call the client.
4. Set in flight, create the client, `await client.payInvoice({ invoice })` with that string and no other field. Do not trim. Do not decode. Do not import `bolt11Invoice.ts`. Ignore the preimage.
5. `finally`: call `close`, then clear in flight. A `close` throw is ignored.
6. On `Nip47WalletError`, call `onWalletFailure`, latch when the return is non-null, and throw the sentence for that reason or the generic sentence.

`keysend`:

1. If latched, throw the latched message.
2. If `'keysend'` is missing, throw `NWC keysend is not available.` Do not latch and do not call `onWalletFailure`.
3. If a pay is already in flight, throw the generic message.
4. `amountSats` must be a positive safe integer, and `amountSats * 1000` must be a safe integer. Otherwise throw the generic message and do not call the client. `destination` must be a non-empty string. Do not trim it. A bad TLV result throws the generic message and does not call the client.
5. Same in-flight, client, `finally`, and wallet-error steps as `payInvoice`. The request is `{ amount: amountSats * 1000, pubkey: destination, tlv_records: records }`. Always include `tlv_records`, even when it is `[]`. Do not include `preimage`.

Do not call `getInfo`, `getBalance`, `listTransactions`, `subscribeNotifications`, or any method that returns a connection URL. Do not pass metadata. One client per pay call, closed before the method settles, so a later recipient opens its own. The provider has no timer.

## Call site

In `createNwcController`'s `getPaymentProvider`, keep the rule that a state other than `connected` resolves null and does not build a provider. When the state is `connected`, pass the connection the controller already holds in memory after `getInfo` or a paste (`walletPubkey`, `secret`, `relays`) and `state.capabilities`. If that memory copy is missing, resolve null. Do not read storage again here. `disconnect` already drops the memory copy.

```ts
return createNwcPaymentProvider(
  {
    walletPubkey,
    secret,
    relays,
    capabilities: state.capabilities,
  },
  (code) => {
    const reason = nwcReconnectReason(code);
    if (reason !== null) {
      store.setState({ status: 'needs_reconnect', reason });
    }
    return reason;
  }
);
```

Use the store variable `createNwcController` already has. Do not add a second secret field. The callback must not close over a string it then puts in a log.

Both surfaces get this provider from that one function. The phone controller is the instance plan 55 builds in `apps/mobile/src/v4v/nwc/nwcController.ts`. The website controller is the instance plan 55 builds in `apps/web/src/utils/value/nwcController.ts`. This plan does not edit those files and does not construct a second client there.

## Keysend warning

Catalog key: `value.payment_methods.keysend_warning`

English, sentence case: `This wallet cannot pay node addresses. Lightning Address recipients can still be paid.`

Area L writes it in the consumer originals for en-US, es, fr, and el-GR. This plan does not edit catalog files. Areas J and K show it when `lightningKeysendWarningApplies` from plan 10 is true, before Submit, on both surfaces. Submit stays enabled. The warning does not name NWC, because WebLN uses the same rule. Do not add a second key, and do not reuse `v4v.alby.*`.

A node recipient then fails through `sendManualBoost`'s existing catch. That is the "skipped the way a failed keysend is today" line in the #770 review: the recipient is failed, and later recipients still run. An invoice-only wallet's `keysend` throws `NWC keysend is not available.` WebLN already throws `WebLN keysend is not available.` Lightning Address recipients still go through `sendLnaddressPayment` and the invoice check.

## Out of scope

The connect screen, secret storage, redaction, Alby file deletion, the boost form, the boost sheet, catalog JSON, `payments.ts`, and the BOLT11 decoder. No app spending cap. No stored budget. No edit to `sendManualBoost.ts`. A later rail does not get a branch in that function. It gets its own send function, as plan 10 describes.
