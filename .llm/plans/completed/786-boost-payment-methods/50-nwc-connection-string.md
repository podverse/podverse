**Cursor model:** Opus 5.5 · **Reasoning:** high

# 50 — NWC connection string

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Add an NWC connection-string check for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R18, R19, R31, R33, R47

## Runs after

20

## Files

packages/v4v-btc-ln/src/nwcConnectionString.ts
packages/v4v-btc-ln/src/nwcConnectionString.test.ts
packages/v4v-btc-ln/src/index.ts

## Tests

Unit tests in `nwcConnectionString.test.ts` (this package's Vitest project, node). No API integration test. No end-to-end spec. No operator command.

Use a fixture secret of 64 hex `a` and a fixture pubkey of 64 hex `b`. The failure object's `JSON.stringify` must not contain that secret, that pubkey, or the input string.

- Two `relay` values and a valid `lud16` succeed. Hex is lowercased when the paste used uppercase.
- Missing `secret`, a second `secret`, a bad scheme, an extra query key, a fragment, userinfo, `http://` relay, `nsec` secret, internal whitespace, and a string longer than 2048 all return `{ ok: false, reason: 'invalid' }`.
- `ws://` is invalid when `allowInsecureRelay` is false and valid when it is true.
- `redactNwcSecretText` removes a `nostr+walletconnect://` string, a `nostr+walletauth://` string, and `nostr+walletauth+alby://…`, and it replaces a `secret=` hex run.
- `parseNwcRelayOverride('', { allowInsecureRelay: false })` is `wss://relay.getalby.com/v1`. A valid `wss://` override is returned. A connection string and an `http://` value fall back to the default.

## Release scratchpad

none

## What this module does

A pure parser and a pure redactor. No network, no storage, no `@getalby/sdk`. Do not call `NWCClient.parseWalletConnectUrl`. That SDK parser accepts `nostrwalletconnect` without the plus, `nsec` and `npub` secrets, and any relay URL, and its error text includes the relay.

Named exports only. NodeNext imports use a `.js` suffix. No `as` type assertions.

```ts
export const NWC_CONNECTION_STRING_MAX_LENGTH = 2048;

export type NwcConnectionFields = {
  walletPubkey: string;
  secret: string;
  relays: string[];
  lud16: string | null;
};

export type NwcParseResult =
  | { ok: true; fields: NwcConnectionFields }
  | { ok: false; reason: 'invalid' };

export function parseNwcConnectionString(
  input: string,
  options: { allowInsecureRelay: boolean },
): NwcParseResult;

export function redactNwcSecretText(text: string): string;

export const NWC_DEFAULT_RELAY_URL = 'wss://relay.getalby.com/v1';

export function parseNwcRelayOverride(
  raw: string | null | undefined,
  options: { allowInsecureRelay: boolean },
): string;
```

`parseNwcRelayOverride` returns `NWC_DEFAULT_RELAY_URL` when `raw` is empty, whitespace, or fails the relay rules below. It never throws. A `nostr+walletconnect://` value is not a relay override and falls back to the default.

## Parse rules

1. Trim the ends. Reject an empty string. Reject when the trimmed length is over 2048. Reject any remaining whitespace (space, tab, newline).
2. The scheme is exactly `nostr+walletconnect://`, lowercase. Reject `nostrwalletconnect`, `Nostr+walletconnect`, a missing `//`, and a missing plus.
3. Reject a `#` fragment and reject userinfo (`user:pass@` or anything before the host that is not the scheme).
4. Parse by replacing the scheme with `https://` and using `URL` plus `URLSearchParams`. Do not use a regex as the parser.
5. The host is the wallet pubkey. It must match `^[0-9a-fA-F]{64}$`. Store it lowercased. Reject `nsec…` and `npub…`.
6. Allowed query keys are only `relay`, `secret`, and `lud16`. Any other key, including `max_amount` or `budget_renewal`, rejects the whole string.
7. `secret` appears exactly once, is non-empty, and matches `^[0-9a-fA-F]{64}$`. Store it lowercased. Reject `nsec1…`.
8. `relay` appears one or more times. Each value is a URL whose protocol is `wss:`. `ws:` is accepted only when `allowInsecureRelay` is true. Reject `http:`, `https:`, an empty host, userinfo, and a URL that does not parse. Store each relay as `url.href` with no userinfo. At least one relay must remain.
9. `lud16` appears at most once. When present it must contain one `@`, a non-empty local part, and a domain with a dot, and it must not contain the secret hex. An invalid `lud16` rejects the whole string. When absent, `lud16` is null.
10. Failure is `{ ok: false, reason: 'invalid' }` and nothing else. Do not copy the input, the secret, or a relay into the result. Success returns the fields and not the raw input.

Callers pass `allowInsecureRelay: nodeEnv !== 'production'`, the same node-env test `isLocalBoostPaymentSkipped` uses in `packages/v4v-metaboost/src/localBoostSkipPayment.ts`. A production paste of `ws://` fails. This function does not read `process.env` itself.

## Redactor

`redactNwcSecretText` returns the input with these replacements, case-insensitive on the scheme:

- `nostr+walletconnect://` plus the following non-whitespace run becomes `[REDACTED]`
- `nostr+walletauth://` and `nostr+walletauth+` plus a name plus `://`, plus the following non-whitespace run, becomes `[REDACTED]`
- `secret=` plus 32 or more hex characters becomes `secret=[REDACTED]`

Do not log inside this module.

## Barrel

In `packages/v4v-btc-ln/src/index.ts`, keep `export * from './bolt11Invoice.js';` (plan 20 adds it directly under `export * from './payments.js';`). Put this line after that bolt11 line:

```ts
export * from './nwcConnectionString.js';
```

Do not add an export in `packages/v4v-helpers/src/index.ts`. Do not edit `packages/v4v-btc-ln/src/payments.ts`.

## Out of scope

Storage, the approval link, encryption, the connect screen, and payment. No app spending cap and no stored budget. Do not send the secret to the Podverse API.
