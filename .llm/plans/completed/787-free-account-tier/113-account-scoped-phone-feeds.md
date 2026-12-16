**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R72

## Runs after

60, 62, 63

## Files

.cursor/rules/mobile-account-scoped-data.mdc

## Tests

No unit test, API integration test, Playwright spec, or Maestro flow. This file is a Cursor rule. The column and the sign-out clear are tested in the Add by RSS plans. Do not add a test here.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## The column that already exists

Do not add a column. Do not add a column named `account_id_text` on `add_by_rss_feed`. Plan 60's device migration adds `owner_account_id_text`. That column is the account scope for a phone-only feed. `playback_local_state.account_id_text` stays the other example of this kind. Both are "keyed by account": a read filters on the current account, and sign-out does not delete the rows.

`owner_account_id_text` is set only for a feed this account follows on this phone and that must never be sent to the server. It is null for a signed-out follow and for a server-pool row (a membership-era follow, or a follow the server already has).

## Classification table

In "Classify every store before you write to it", replace the three example cells. Leave the Kind and On session end headers.

**Device data.** Subscriptions, signed-out Add by RSS feeds (owner null; hidden while any account is signed in; shown again after sign-out), signed-out Add by RSS credentials (owner `signed-out-device`, kept through sign-in and sign-out), downloads, `channel_seen`, public directory caches, the last-playback snapshot. **Kept.** Documented in `clearSession`.

**Account data.** Account snapshot, `queue_cache`, playlists and their owned or followed flags, reconcile conflicts, Add by RSS credentials for a server-pool feed (SecureStore plus `add_by_rss_credential_index`; cleared on sign-out), anything fetched from a `*Private` / `/account/*` / `/queue/*` route. **Cleared.**

**Keyed by account.** `playback_outbox`, `playback_local_state` (`account_id_text`), `add_by_rss_feed` rows with `owner_account_id_text` set, and the SecureStore username and password for those feed URLs. **Kept.** Every read filters on the current account. A different account on this phone does not see the rows or the secrets.

Replace the sentence "If it is account data and has no `account_id_text` column, it must be cleared." with:

If it is account data and nothing on the row records which account it belongs to, it must be cleared. `account_id_text` and `owner_account_id_text` are both that record. A keyed store is not cleared on sign-out. A read still filters on the current account.

## Phone-only feeds and passwords

Add this section after the classification table, before "Where clearing happens".

### Phone-only Add by RSS

A feed with `owner_account_id_text` set is that account's row on this phone.

- Hidden when signed out, and hidden when a different account is signed in. Shown when that same account signs in on this phone.
- Never sent to the server. Sign-in does not upload it. A later membership does not upload it and does not clear the owner.
- A server refresh does not replace its bundle.
- A membership-era row stays owner null. After a lapse the phone may store a bundle for it. After renewal, a server refresh replaces that bundle only when the server copy is newer.

`clearSession` still runs for every session end. It does not delete `add_by_rss_feed` rows. It does not delete a SecureStore entry whose feed URL is `owner_account_id_text` for the account that is signing out. It still deletes that account's server-pool Add by RSS credentials. The index row for a kept secret stays, because the next sign-in finds the secret through the index.

Another account's reads use the current account id, so they do not read these secrets. Deleting the account still deletes every secret for that account, including phone-only ones (`clearAccount`). That is not sign-out. Switching the API host still deletes every account credential, including phone-only ones, and then deletes the local tables.

Signed-out feeds (owner null, followed while signed out) stay device data. They stay hidden while signed in, including when the person does not select them at the sign-in offer, and including every signed-out feed when the account is lapsed.

## Related

Replace the related bullet that says queue and history are signed-in only with: what a signed-out person keeps. Queue sync stays membership. Phone-only Add by RSS feeds are keyed by account, not cleared.

## Out of this plan

Do not edit `add-by-rss-client-held-credentials.mdc`, `add-by-rss-data-contracts.mdc`, `mobile-react-native.mdc`, or `mobile-anonymous-vs-account-features.mdc`. Plans 60, 61, and 62 own the first three. Plan 111 owns the feature rule and states the same sign-out facts in shorter form. Do not edit product code or string catalogs. Do not change `clearAccountCredentials` in this plan. The product change is already specified in plans 60, 62, and 63.
