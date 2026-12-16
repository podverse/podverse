# 13 — Secret redaction hardening

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R16

## Runs after

12

## Problem

`redactNwcSecretText` in `packages/v4v-btc-ln/src/nwcConnectionString.ts` uses four patterns:
the two URI schemes, `secret=<hex>`, and an unescaped JSON field. It misses:

- escaped JSON, such as `\"secret\":\"<hex>\"` inside a stringified error
- URL-encoded links, such as `nostr%2Bwalletconnect%3A%2F%2F...` and `secret%3D<hex>`
- `nsec1...` Nostr secret keys
- a bare 64-character hex string with no label

It feeds the mobile sync event log, its repository, and the debug trace.

## Change

1. Before matching, also check a copy decoded once with `decodeURIComponent`, inside try/catch.
   When the decoded copy holds a secret, redact the whole original value.
2. Match the schemes and `secret` labels case-insensitively, with or without JSON escaping.
3. Redact `nsec1` followed by bech32 characters.
4. Redact every run of exactly 64 hex characters not bounded by more hex. This also hides
   public keys and payment hashes in these logs. That is accepted: none of them is needed to
   diagnose a failure, and a public key cannot be told apart from a secret by shape.
5. Keep it a pure function with no allocation of the secret elsewhere. Return a fixed
   placeholder such as `[redacted]`.
6. Confirm each log path calls it last, after any `JSON.stringify` or string join:
   `rg -n "redactNwcSecretText" apps/mobile/src packages`.

## Files

- `packages/v4v-btc-ln/src/nwcConnectionString.ts` and its test file
- Call sites found by the `rg` above, only when one redacts before it formats

## Tests

One table test with each form above, mixed into normal text. Assert the output holds no
64-hex run and no `nsec1`, and that ordinary text such as a feed URL with a short hex id
survives.

## Release scratchpad

None.
