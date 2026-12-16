**Cursor model:** Opus 5.5 · **Reasoning:** high

# 20 — Invoice amount check

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18, R19, R31, R33, R41

R18: this prompt stays Opus 5.5 · high. The request's model routing locks the invoice check there because it is money.

R19: this plan is required item 1 in `00-SECURITY-AND-STORES.md` (check the invoice before paying it). The other required security items belong to areas D, E, and I.

R31 and R33: do not edit `evaluateFeatureAccess`, `FEATURE_REQUIRED_TIER`, subscribe, follows, queue, history, Add by RSS, playback position, or renewal reminder timing. Do not look for #787. This plan does not change when that work lands.

## Runs after

none

## Files

packages/v4v-btc-ln/src/bolt11Invoice.ts
packages/v4v-btc-ln/src/bolt11Invoice.test.ts
packages/v4v-btc-ln/src/payments.ts
packages/v4v-btc-ln/src/payments.test.ts
packages/v4v-btc-ln/src/sendManualBoost.test.ts
packages/v4v-btc-ln/src/index.ts

`payments.ts` is the pay path. The anchor is `sendLnaddressPayment`: after the `if (!invoice?.pr)` throw, before `await provider.payInvoice(invoice.pr)`.

`index.ts` gains one line, directly under `export * from './payments.js';`:

```ts
export * from './bolt11Invoice.js';
```

Areas E and I may add later export lines in that file. They keep this line.

Do not edit `boostPaymentProvider.ts`, `sendManualBoost.ts`, `blip10.ts`, `package.json`, app files, catalogs, or `apps/mobile/package.json`. Do not add an npm dependency.

`sendManualBoost.test.ts` is in this list because its mock invoice is the string `lnbc1test`. After this check, that string is unreadable, `payInvoice` is not called, and the existing lnaddress expectations fail. The test file is updated in this change. `sendManualBoost.ts` stays as it is: its `catch` already reports `{ type: 'failed', id, error }` for a thrown `Error`.

## Tests

Unit tests only, in this package. Vitest include is `src/**/*.test.ts`, `environment: 'node'`.

- `bolt11Invoice.test.ts`: the published BOLT11 examples below, both amount directions, expiry at the boundary, the default one-hour expiry, a missing amount, bad checksum, bad multiplier, sub-millisatoshi amount, case, and the refusal text.
- `payments.test.ts`: `sendLnaddressPayment` calls `payInvoice` only when the check passes, and throws the fixed sentence otherwise.
- `sendManualBoost.test.ts`: the lnaddress fixture becomes the coffee invoice, and those recipients use `finalAmountSats: 250_000`.

No API integration test, Playwright spec, or Maestro flow. No screen or route changes. Web and mobile already show a thrown `Error` message as that recipient's failure (`getErrorMessage` in `useBoostPayments.ts`, `mobileBoostFailureCopy` in `mobileBoostFailureCopy.ts`).

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Do not edit `release-notes/scratchpad/README.md`. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Lightning invoice amount check

- Surfaces: web, mobile
- Change: Before a Lightning Address invoice is paid, the app reads the BOLT11 invoice and pays it only when the amount is the amount the listener chose and the invoice has not expired. A mismatch, an expiry, or an unreadable invoice fails that recipient and does not pay it.
- Who notices: a listener whose Lightning Address host returns an invoice for a different amount, or an invoice that has already expired. That recipient fails instead of the wallet being handed a different amount.
- Operator steps: none
```

## What changes

`sendLnaddressPayment` in `packages/v4v-btc-ln/src/payments.ts` fetches a Lightning Address invoice and passes `invoice.pr` straight to `provider.payInvoice`. It never reads the invoice. WebLN usually asks the listener to confirm. NWC pays with no prompt, up to the wallet budget. A Lightning Address host can return an invoice for a different amount than `amountMsat`.

Decode the invoice in `@podverse/v4v-btc-ln` and refuse to pay unless the amount is exactly `amountMsat` and the invoice has not expired. Both apps already import this package. The refusal throws, and `sendManualBoost` fails that recipient the same way it fails `'Payment amount outside LNURL limits.'` and `'Unable to fetch LNURL invoice.'`

`sendKeysendPayment` is unchanged. Keysend has no BOLT11 invoice.

The local skip switch returns before `sendManualBoost` (`shouldSkipLightningForMetaboostPost` in `useBoostPayments.ts`, and the same flag in `useBoostSheetSend.ts`). It never reaches this check. Leave it.

## Decoder

New module `packages/v4v-btc-ln/src/bolt11Invoice.ts`. Named exports only. Relative imports use the `.js` specifier.

```ts
export type Bolt11InvoiceRefusal = 'unreadable' | 'amount_mismatch' | 'expired';

export type Bolt11InvoiceCheck =
  | { ok: true }
  | { ok: false; reason: Bolt11InvoiceRefusal };

export const checkBolt11InvoicePayable = (params: {
  invoice: string;
  amountMsat: number;
  nowMs: number;
}): Bolt11InvoiceCheck

export const bolt11InvoiceRefusalMessage = (
  reason: Bolt11InvoiceRefusal
): string
```

`payments.ts` imports those two functions. It does not re-export them. The barrel line is the only public re-export, so the names are not exported twice.

No `light-bolt11-decoder`, `bolt11`, `bech32`, or `@scure/base`. A file dependency's own dependencies are not installed for Metro unless they are also declared in `apps/mobile/package.json`, and this area does not edit that file. The reader in this module is plain TypeScript: BIP-173 bech32 plus the BOLT11 human-readable amount, the 35-bit timestamp, and the expiry tag. Do not cap bech32 at 90 characters. BOLT11 invoices are longer than that.

Do not verify the secp256k1 signature, and do not recover a node key. The checksum is the integrity check this gate uses. The wallet still pays. A comment in the module may say that, in those words. Do not mention a plan, a step, or a path under `.llm/plans/`.

### Read order

Return the first matching reason. Do not throw from `checkBolt11InvoicePayable`.

1. **unreadable** — the string is not a BOLT11 invoice this reader accepts, or the timestamp plus expiry does not fit the rules below.
2. **amount_mismatch** — the invoice has no amount, the amount is not exactly `amountMsat`, or `amountMsat` is not a positive safe integer.
3. **expired** — the amount matched, and `nowMs` is past the expiry instant, or `nowMs` is not a finite number.

A wrong amount on an already expired invoice reports `amount_mismatch`.

### String rules

- Not a string, or empty: unreadable.
- Mixed case: unreadable. An all-uppercase copy of a valid invoice is lowercased, then read. BIP-173 rejects mixed case.
- Do not trim. Do not strip a `lightning:` prefix. Either is unreadable.
- Bech32 checksum must verify. The separator is the last `1`. A bad checksum, including `lnbc1test` and the coffee invoice with the last character changed, is unreadable.

### Prefix and amount

The human-readable part starts with `ln`. The currency prefix is the longest match of `bcrt`, `tbs`, `tb`, then `bc`. Anything else, including `sb`, is unreadable. Mainnet, testnet, signet, and regtest are all payable when the amount and expiry match. Local Lightning uses regtest.

After the currency prefix, the rest of the human-readable part is either empty or a positive decimal integer with an optional multiplier `m`, `u`, `n`, or `p`. Any other character, including the `x` in the invalid example below, is unreadable.

Convert with `BigInt`, not floating point. `value` is that integer.

| Multiplier | Millisatoshis |
| --- | --- |
| none | `value * 100_000_000_000n` |
| `m` | `value * 100_000_000n` |
| `u` | `value * 100_000n` |
| `n` | `value * 100n` |
| `p` | `value / 10n`, and only when `value % 10n === 0n` |

A `p` amount whose last digit is not `0` is unreadable. Leading zeros are allowed; the integer value is what is compared. An explicit zero amount is a present amount of `0n`, which does not match a positive request, so the reason is `amount_mismatch`, not `unreadable`.

An empty amount (the human-readable part is only `ln` plus the currency prefix) is a successful read with no amount, then `amount_mismatch`.

`amountMsat` must be a positive safe integer (`Number.isSafeInteger` and `> 0`). Otherwise `amount_mismatch`. Compare with `BigInt(amountMsat) === invoiceMsat`. A higher invoice and a lower invoice both refuse. Do not coerce the invoice amount through `Number`.

Checked amounts from the examples:

- `2500u` = `250_000_000` msat (250_000 sats, which is what `sendManualBoost` computes as `finalAmountSats * 1000`)
- `20m` = `2_000_000_000` msat
- `9678785340p` = `967_878_534` msat

### Timestamp, tags, expiry

After the checksum, the data is 5-bit groups. The first 7 groups are the timestamp, big-endian. The last 104 groups are the signature; ignore their contents. The groups between them are tagged fields.

Each tag is one group of type, two groups of length (big-endian), then that many data groups. If a length runs past the signature, the invoice is unreadable. Unknown tag types are skipped. Tags `r` (3) and `f` (9) may repeat. Do not read description, description hash, payment secret, routes, fallback, features, or the payment hash. Do not compare any of those to the LNURL metadata.

Tag type `6` is expiry, in seconds, big-endian, from that tag's data groups. More than one type `6` tag is unreadable. No type `6` tag means 3600 seconds. The value must be an integer `>= 0`. If it is larger than `Number.MAX_SAFE_INTEGER`, the invoice is not expired: a millisecond clock cannot pass it. The same when `(timestamp + expirySeconds) * 1000` is not a safe integer.

Otherwise the invoice is expired when `nowMs >= (timestamp + expirySeconds) * 1000`. There is no grace interval. An invoice whose timestamp is still in the future is payable when the amount matches and that instant has not been reached.

`nowMs` that is not a finite number, after a readable invoice whose amount matched, is `expired`. `sendLnaddressPayment` passes `Date.now()`.

## Call site

In `sendLnaddressPayment`, keep the LNURL limit check and the missing-`pr` check as they are. Then:

```ts
const invoiceCheck = checkBolt11InvoicePayable({
  invoice: invoice.pr,
  amountMsat,
  nowMs: Date.now(),
});
if (!invoiceCheck.ok) {
  throw new Error(bolt11InvoiceRefusalMessage(invoiceCheck.reason));
}
await provider.payInvoice(invoice.pr);
```

Do not call `attachProviderFailure`. Do not log the invoice, the amounts, or the error. Do not put `invoice.pr` or either amount in the message. Do not request the LNURL callback again when the check fails. The fetch already returned a `pr`.

Exact messages, including the period:

| Reason | Message |
| --- | --- |
| `unreadable` | `Lightning invoice could not be read.` |
| `amount_mismatch` | `Lightning invoice amount does not match the payment.` |
| `expired` | `Lightning invoice has expired.` |

These stay English `Error` messages, the same as `'Payment amount outside LNURL limits.'`. Do not add catalog keys. Area L does not translate these sentences.

## Fixtures

Copy these strings exactly. They are the BOLT11 examples, except the regtest and signet rows: those are the hashed-description body with the human-readable part changed to `lnbcrt20m` and `lntbs20m` and the checksum recomputed. Their signatures are not for that prefix. This reader ignores the signature, so they are valid fixtures here and would fail a signature check.

Coffee. Amount `250_000_000` msat. Timestamp `1496314658`. Expiry `60`.

`lnbc2500u1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpu9qrsgquk0rl77nj30yxdy8j9vdx85fkpmdla2087ne0xh8nhedh8w27kyke0lp53ut353s06fv3qfegext0eh0ymjpf39tuven09sam30g4vgpfna3rh`

Hashed description. Amount `2_000_000_000` msat. Timestamp `1496314658`. No expiry tag, so 3600 seconds.

`lnbc20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gp7ynn44`

Donation. No amount. Timestamp `1496314658`. No expiry tag.

`lnbc1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdpl2pkx2ctnv5sxxmmwwd5kgetjypeh2ursdae8g6twvus8g6rfwvs8qun0dfjkxaq9qrsgq357wnc5r2ueh7ck6q93dj32dlqnls087fxdwk8qakdyafkq3yap9us6v52vjjsrvywa6rt52cm9r9zqt8r2t7mlcwspyetp5h2tztugp9lfyql`

Pico. Amount `967_878_534` msat. Timestamp `1572468703`. Expiry `604800`.

`lnbc9678785340p1pwmna7lpp5gc3xfm08u9qy06djf8dfflhugl6p7lgza6dsjxq454gxhj9t7a0sd8dgfkx7cmtwd68yetpd5s9xar0wfjn5gpc8qhrsdfq24f5ggrxdaezqsnvda3kkum5wfjkzmfqf3jkgem9wgsyuctwdus9xgrcyqcjcgpzgfskx6eqf9hzqnteypzxz7fzypfhg6trddjhygrcyqezcgpzfysywmm5ypxxjemgw3hxjmn8yptk7untd9hxwg3q2d6xjcmtv4ezq7pqxgsxzmnyyqcjqmt0wfjjq6t5v4khxsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygsxqyjw5qcqp2rzjq0gxwkzc8w6323m55m4jyxcjwmy7stt9hwkwe2qxmy8zpsgg7jcuwz87fcqqeuqqqyqqqqlgqqqqn3qq9q9qrsgqrvgkpnmps664wgkp43l22qsgdw4ve24aca4nymnxddlnp8vh9v2sdxlu5ywdxefsfvm0fq3sesf08uf6q9a2ke0hc9j6z6wlxg5z5kqpu2v9wz`

Testnet. Amount `2_000_000_000` msat. Timestamp `1496314658`. No expiry tag.

`lntb20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygshp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqfpp3x9et2e20v6pu37c5d9vax37wxq72un989qrsgqdj545axuxtnfemtpwkc45hx9d2ft7x04mt8q7y6t0k2dge9e7h8kpy9p34ytyslj3yu569aalz2xdk8xkd7ltxqld94u8h2esmsmacgpghe9k8`

Regtest fixture. Same amount, timestamp, and default expiry as the hashed-description invoice.

`lnbcrt20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gpkwha3a`

Signet fixture. Same amount, timestamp, and default expiry.

`lntbs20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gpmaeyqv`

Bad multiplier. Checksum is valid. The `x` is not a multiplier. Unreadable.

`lnbc2500x1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpusp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygs9qrsgqrrzc4cvfue4zp3hggxp47ag7xnrlr8vgcmkjxk3j5jqethnumgkpqp23z9jclu3v0a7e0aruz366e9wqdykw6dxhdzcjjhldxq0w6wgqcnu43j`

Sub-millisatoshi. Checksum is valid. The `p` amount does not end in `0`. Unreadable.

`lnbc2500000001p1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpusp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygs9qrsgq0lzc236j96a95uv0m3umg28gclm5lqxtqqwk32uuk4k6673k6n5kfvx3d2h8s295fad45fdhmusm8sjudfhlf6dcsxmfvkeywmjdkxcp99202x`

### Checker cases

Payable (`ok: true`) at `nowMs = timestamp * 1000`, with the matching amount:

- coffee, hashed description, pico (use timestamp `1572468703`), testnet, regtest fixture, signet fixture
- coffee at `nowMs = (1496314658 + 59) * 1000`
- hashed description at `nowMs = (1496314658 + 3599) * 1000`
- the coffee invoice in all uppercase

`expired`:

- coffee at `nowMs = (1496314658 + 60) * 1000`
- hashed description at `nowMs = (1496314658 + 3600) * 1000`
- coffee with a matching amount and `nowMs` of `Number.NaN`

`amount_mismatch`:

- coffee with `250_000_001` and with `249_999_999`
- donation invoice at `nowMs = 1496314658 * 1000` with `amountMsat` `250_000_000`
- coffee with `amountMsat` `0`, `-1`, `1.5`, and `Number.NaN`

`unreadable`:

- `lnbc1test`, `''`, `'lightning:' + coffee`
- coffee with the last character changed
- the bad-multiplier example and the sub-millisatoshi example
- a mixed-case coffee invoice

Each refusal's message is the sentence in the table, and the message does not contain `lnbc`.

### `sendLnaddressPayment` cases

Mock `request` from `@podverse/helpers-requests` the same way `sendManualBoost.test.ts` does. The well-known response stays a payRequest whose `minSendable` is `1000` and whose `maxSendable` is `100000000000`. The callback returns the coffee invoice.

- `amountMsat` `250_000_000`, `Date.now` at `1496314658 * 1000`: `payInvoice` is called once with the coffee string.
- `amountMsat` `1000` (inside the LNURL limits, so the limit throw does not hide the check), same clock: `payInvoice` is not called, and the thrown message is `Lightning invoice amount does not match the payment.`
- matching amount, `Date.now` at `(1496314658 + 60) * 1000`: not called, message is `Lightning invoice has expired.`
- callback `pr` of `lnbc1test`, matching amount, clock inside the window: not called, message is `Lightning invoice could not be read.`
- callback data with no `pr`: still throws `Unable to fetch LNURL invoice.` and does not call `payInvoice`.

Spy `Date.now`. Do not use fake timers. The LNURL helper sleeps on retry, and these cases do not retry.

### `sendManualBoost.test.ts`

In that file's `sendManualBoost` describe, spy `Date.now` to `1496314658 * 1000` in `beforeEach` and restore it in `afterEach`. The callback `pr` becomes the coffee invoice.

Set `finalAmountSats: 250_000` on every lnaddress recipient that is expected to succeed:

- pays an lnaddress recipient with the invoice and does not keysend
- the lnaddress row in "sends the larger node split before the smaller lnaddress"
- the lnaddress row in "still pays the smaller lnaddress when the largest keysend rejects"
- pays an lnaddress invoice with no comment and no keysend

Leave the zero-amount lnaddress row at `0`. Leave node recipients at `1` sat. Replace each `toHaveBeenCalledWith('lnbc1test')` with the coffee invoice. Split order, bLIP records, and the unsupported-type failure stay as they are.

## Out of scope

- Signature verification, payment-hash checks, and comparing the description hash to LNURL metadata.
- A second fetch when the invoice is wrong.
- Keysend, the skip switch, `BoostPaymentProvider`, and `sendManualBoost.ts`.
- Catalog copy, the boost form, and NWC. Area I calls this same `sendLnaddressPayment` path. It does not pay an invoice from the adapter without this check, and it does not edit `payments.ts`.

## Decisions

- The reader lives in this package and does not verify the signature. The alternative was `light-bolt11-decoder` plus `@scure/base`, which would also have to be declared on the mobile app. This area does not edit app files, and Metro does not install a file-package dependency on its own.
- Expiry uses the BOLT11 instant with no grace. The alternative was a few seconds of clock skew.
- A refused invoice fails that recipient once. The alternative was to request another invoice from the callback.
- Testnet, signet, and regtest invoices are payable when the amount and expiry match. The alternative was mainnet only, which would break local Lightning.
- More than one expiry tag is unreadable. The alternative was to keep the first tag.
