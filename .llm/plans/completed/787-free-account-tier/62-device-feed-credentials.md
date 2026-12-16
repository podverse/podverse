**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R73

## Runs after

61-free-account-phone-parse.md

## Files

apps/mobile/src/lib/addByRss/credentials.ts
apps/mobile/src/lib/addByRss/credentials.test.ts
apps/mobile/src/data/repositories/addByRssCredentialStore.ts
apps/mobile/src/data/clearLocalLibraryForApiSwitch.ts
apps/mobile/src/auth/AuthProvider.tsx
.cursor/rules/add-by-rss-client-held-credentials.mdc

## Tests

Add `credentialIndexRowsClearedOnSignOut` cases to `apps/mobile/src/lib/addByRss/credentials.test.ts`. No API integration test, Playwright spec, or Maestro flow. The decision is which index rows sign-out deletes. SecureStore is not part of the unit test.

## Release scratchpad

## Phone-only Add by RSS passwords stay on the phone

- Surfaces: mobile
- Change: The username and password for a feed a free or lapsed account keeps on the phone stay in secure storage, keyed to that account. They are still there after sign-out, and that account can use them the next time it signs in on this phone. Passwords for feeds the account follows on the server still end at sign-out. Switching the API host still removes every account password, including the phone-only ones.
- Who notices: a person who saved a password on a phone-only Add by RSS feed, then signed out and signed back in with the same account.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What sign-out deletes

Plan 61 stores a free account's username and password under that account id. This plan is what sign-out does with those entries.

`credentialIndexRowsClearedOnSignOut` in `apps/mobile/src/lib/addByRss/credentials.ts`:

```typescript
export const credentialIndexRowsClearedOnSignOut = (params: {
  deviceOnlyFeeds: readonly { feedUrl: string; ownerAccountIdText: string }[];
  indexRows: readonly { accountIdText: string; feedUrl: string }[];
}): { accountIdText: string; feedUrl: string }[] => {
  /* keep a row only when isAccountCredentialOwner is false,
     or the same account id and the same canonical feed URL
     appear in deviceOnlyFeeds */
};
```

Compare feed URLs with `toAddByRssCredentialFeedUrl`. A signed-out index row (`signed-out-device`) is not cleared. An account index row whose feed URL is `owner_account_id_text` on `add_by_rss_feed` for that same account is not cleared. Every other account index row is cleared. The function does not need the session snapshot. A previous account's phone-only feed stays keyed to that account. Another account's reads use the current account id, so they do not read these secrets.

Tests:

- Signed-out index row: kept.
- Account index row with a matching owner and feed URL: kept.
- Account index row with the same URL and a different account id: cleared.
- Account index row with no matching owner row: cleared.
- Two accounts, each with one phone-only feed: each keeps its own row and loses a server-pool row.

`clearAccountCredentials` loads every credential index row and every `add_by_rss_feed` row with a non-null `owner_account_id_text`, runs this function, deletes those secrets, and deletes those index rows. It keeps the matching secrets and index rows. The index is how a later sign-in finds the secret. Deleting the secret and leaving the index, or the reverse, is wrong.

`clearAccount(accountIdText)` still deletes every secret for that one account, including phone-only feeds. It has no caller today. Leave it. An account deletion is not sign-out.

Update the comment on `isAccountCredentialOwner`. An account owner is still any owner other than `signed-out-device`. Do not say that every account entry ends with the session.

Update the comment on `clearAccountCredentials`. It deletes account entries that are not a phone-only feed's pair. Phone-only pairs stay. The signed-out user's entries stay.

## API host switch still wipes them

`clearLocalLibraryForApiSwitch` calls `clearAccountCredentials` and then deletes the SQLite tables. If sign-out starts keeping phone-only secrets, that call would leave them in SecureStore after the index is gone.

Add `clearEveryAccountAddByRssCredential` on the store. It is today's `clearAccountCredentials` body: every index row for which `isAccountCredentialOwner` is true, secret and index row, including phone-only feeds. `clearLocalLibraryForApiSwitch` calls that instead, before `initializeDatabase` and the table delete. The existing restore of signed-out index rows stays. Do not call the sign-out function from the API-host switch.

## Session comment and the rule

`AuthProvider.clearSession` still calls `clearAccountCredentials`. Replace the comment that account Add by RSS credentials end with the session. Usernames and passwords for feeds this phone keeps for an account stay in SecureStore, keyed to that account. Usernames and passwords for feeds the account follows on the server end with the session. Credentials saved while signed out stay.

In `.cursor/rules/add-by-rss-client-held-credentials.mdc`, update the sign-out sentences. An account's entries for a server-pool feed are cleared on sign-out. Entries for a feed whose `owner_account_id_text` is that account stay through sign-out and are used again when that account signs in on this phone. The signed-out owner's entries stay, as they do today. Sign-up still moves credentials of feeds saved to the new account and deletes credentials of removed feeds. Switching the API host deletes every account entry, including phone-only ones. Leave the device-parse sentence that plan 61 wrote. Do not edit `mobile-account-scoped-data.mdc` or `mobile-anonymous-vs-account-features.mdc`. Area K writes those.

In the same file, update the Related bullet for **mobile-account-scoped-data** that says an account's credentials clear on sign-out. A phone-only password for that account stays through sign-out. A server-pool password still clears. The signed-out owner's credentials still stay.

Leave `completeMobilePasswordLogin.ts`, picker screens, and string catalogs as they are. Do not cite a plan number or a row id in a comment.
