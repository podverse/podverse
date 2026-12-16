**Cursor model:** Opus 5.5 · **Reasoning:** high

# 54 — NWC secret redaction

## Issue

Record [GitHub #786](https://github.com/podverse/podverse/issues/786) and [GitHub #770](https://github.com/podverse/podverse/issues/770) on this change. One commit subject names both, for example `Redact an NWC connection string from the phone log for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R18, R19, R31, R33, R44, R45

## Runs after

50

## Files

apps/mobile/src/data/repositories/syncEventLog.ts
apps/mobile/src/data/repositories/syncEventLog.test.ts
apps/mobile/src/data/repositories/syncEventLogRepository.ts
apps/mobile/src/debug/debugTrace.ts
apps/mobile/src/debug/debugTrace.test.ts

## Tests

Extend the existing unit tests. No API integration test. No end-to-end spec. No operator command.

Use a fixture `nostr+walletconnect://` plus 64 hex `a` plus `?secret=` plus 64 hex `b`.

- `serializeSyncEventLogDetails` of a details object whose `media_url` is that fixture does not contain `nostr+walletconnect://` or the secret hex.
- `formatSyncEventLogEntryReport` of an entry whose `message` is that fixture does not contain the scheme or the secret hex.
- `redactDebugTraceText` of a line that contains the fixture does not contain the scheme or the secret hex. Existing debug-trace cases still pass.
- A message that is only `Could not connect` stays unchanged.

## Release scratchpad

none

## Where to redact

`redactUrlCredentials` only replaces query values, so a `nostr+walletconnect://` string without a query, or the scheme plus pubkey, stays in the text. `redactDebugTraceText` strips the query and still leaves `nostr+walletconnect://<pubkey>`.

Call `redactNwcSecretText` from plan 50.

- `serializeSyncEventLogDetails`: run `redactNwcSecretText` on every string value, then keep the existing `redactUrlCredentials` pass for `engine_url`, `feed_url`, and `media_url`.
- `syncEventLogRepository.append`: store `redactNwcSecretText(event.message)`, not the raw message. Details already go through `serializeSyncEventLogDetails`.
- `formatSyncEventLogEntryReport`: run `redactNwcSecretText` on the message and on the formatted details before they are joined, so an older row that still holds a URI is not copied into the report.
- `redactDebugTraceText`: run `redactNwcSecretText` on the text before the existing URL-query strip.

Thrown errors from plans 50 and 52 use the fixed codes `invalid`, `timed_out`, `cancelled`, `unavailable`, and `failed`. They do not interpolate a URI. This plan does not change those types. A test in plan 52 already checks the failure object. This plan checks the log sinks.

There is no Sentry call in the app. Cloudflare analytics must not receive the URI; plan 55 never puts it in a URL or a data attribute. The MetaBoost body stays name, message, and amount (area I). This plan does not edit MetaBoost.

Do not expand `packages/helpers-backend/src/redactForLog.ts`. That helper matches key names, and the phone cannot import `helpers-backend`. The secret must not reach the API. Do not add a crash reporter.

## Out of scope

The parser (plan 50), storage, and the connect screen. No app maximum. No stored budget.
