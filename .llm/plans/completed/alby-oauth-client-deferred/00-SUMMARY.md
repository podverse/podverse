# Alby OAuth client — closed

Status: closed. The phone never shipped this login.

The phone connects a Lightning wallet with Nostr Wallet Connect. Alby Hub is one of those wallets. Do not register an OAuth client, and do not set a client id.

A phone that still holds secrets from an earlier build deletes them on first launch. The keys are `v4v.alby.tokens`, `v4v.alby.display`, and `v4v.alby.oauth_pending`.

Value for Value shows only when `EXPO_PUBLIC_MOBILE_V4V_ENABLED` is `1`.

See [docs/v4v/DOCS-V4V.md](/docs/v4v/DOCS-V4V.md) and issue #770.
