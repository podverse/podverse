**Cursor model:** Opus 5.5 · **Reasoning:** high

# 53 — NWC encryption

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Choose NWC encryption the way the wallet lists it for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R18, R19, R31, R33, R49

## Runs after

50

## Files

packages/v4v-btc-ln/src/nwcEncryption.ts
packages/v4v-btc-ln/src/nwcEncryption.test.ts
packages/v4v-btc-ln/src/index.ts
packages/v4v-btc-ln/package.json
apps/mobile/fdroid/DRIFT.md

## Tests

Unit tests of `preferredNwcEncryption` with plain tag fixtures. No relay. No API integration test. No operator command.

- encryption tag `nip44_v2 nip04` → `nip44_v2`
- encryption tag `nip04` → `nip04`
- encryption tag empty → null
- no tags → `nip04`
- `v` tag `1.0` and no encryption tag → `nip44_v2`
- encryption tag `nip44_v2` together with `v` `1.0` → `nip44_v2`

## Release scratchpad

none

## Preference

`preferredNwcEncryption` matches `NWCClient._findPreferredEncryptionType` in `@getalby/sdk` 9.0.0 (private method; the public client applies it on the first request).

Input is the info event's tags, as pairs:

```ts
export type NwcEncryptionName = 'nip44_v2' | 'nip04';

export function preferredNwcEncryption(
  tags: ReadonlyArray<readonly string[]>,
): NwcEncryptionName | null;
```

Rules, in order:

1. If an `encryption` tag exists, its value is a space-separated list and that list replaces the default. When the list contains `nip44_v2`, return `nip44_v2`. Else when it contains `nip04`, return `nip04`. Else return null.
2. When no `encryption` tag exists and a `v` tag's space-separated value contains `1.0`, return `nip44_v2` (the SDK's default list is `nip04`, and version `1.0` also adds `nip44_v2`, and `nip44_v2` wins).
3. When neither tag exists, return `nip04`.

Plan 52 calls this after the event is verified. A null result means plan 52 does not construct `NWCClient` and does not save the secret. The connect failure is `encryption_unsupported`.

When the result is non-null, plan 52 constructs `new NWCClient({ relayUrls, walletPubkey, secret })` and lets `getInfo()` select the scheme. Do not add a log line. The SDK may `console.warn` about NIP-04 deprecation; do not pass the secret into any log of our own. Catch SDK errors in plan 52 and map them to the fixed failure codes.

This file does not import `@getalby/sdk`. `packages/v4v-btc-ln/package.json` gains `@getalby/sdk` and `nostr-tools`. Use the `nostr-tools` major that `@getalby/sdk` declares, as a direct dependency, so the app resolves one copy. Leave the package version at 5.6.0. Do not reimplement NIP-44. Do not edit `payments.ts`.

In `packages/v4v-btc-ln/src/index.ts`, keep `export * from './bolt11Invoice.js';` and plan 50's connection-string export. Add `export * from './nwcEncryption.js';`.

Read `apps/mobile/fdroid/DRIFT.md` before editing. Do not empty it. Add one History bullet on the day the change lands: `@getalby/sdk` and `nostr-tools` are JavaScript dependencies of `@podverse/v4v-btc-ln`. The mobile app imports `@getalby/sdk/nwc` only. No native module and no camera library. The dependency scan is unchanged.

## Out of scope

Parsing, storage, the approval subscription, and payment. No app maximum. No stored budget.
