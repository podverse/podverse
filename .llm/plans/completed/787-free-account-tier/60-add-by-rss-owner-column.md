**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R41, R42, R45

## Runs after

none

## Files

apps/mobile/src/data/db/schema.ts
apps/mobile/src/data/db/migrations.ts
apps/mobile/src/data/db/migrations.test.ts
apps/mobile/src/prefs/addByRSSFeeds.ts
apps/mobile/src/data/repositories/addByRssDevicePath.ts
apps/mobile/src/data/repositories/addByRssDevicePath.test.ts
apps/mobile/src/data/repositories/addByRssRepository.ts
apps/mobile/src/data/repositories/addByRssLoginSettle.ts
apps/mobile/src/hooks/useAddByRssFeeds.ts
.cursor/rules/add-by-rss-data-contracts.mdc

## Tests

Update `apps/mobile/src/data/db/migrations.test.ts` and `apps/mobile/src/data/repositories/addByRssDevicePath.test.ts` as specified below. No API integration test, Playwright spec, or Maestro flow. This plan does not change a route or a screen. Existing rows keep null in both new columns, so lists stay as they are until a later plan writes them.

## Release scratchpad

## Add by RSS rows can remember an account

- Surfaces: mobile
- Change: The phone's Add by RSS table can store which account a feed belongs to, and when this phone last stored a parsed copy of that feed. Existing feeds are unchanged. Signing in and signing out still show the same feeds they show today.
- Who notices: no one from this plan alone. Later plans in this set write the columns.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## One row per feed URL

`add_by_rss_feed.feed_url` stays the primary key. Do not add a second row for the same URL, and do not change the primary key. Downloads, seen state, live status, and auto-download already key one feed URL as one channel id.

Two nullable columns, migration version 11, no new index, no backfill:

| Column | Drizzle field | Meaning |
| --- | --- | --- |
| `owner_account_id_text TEXT` | `ownerAccountIdText` | Set only for a feed this account follows on this phone and that must never be sent to the server. Null for a signed-out follow and for a server-pool row (a membership-era follow, or a follow the server already has). |
| `device_bundle_written_at INTEGER` | `deviceBundleWrittenAt` | Epoch milliseconds when this phone last stored a parsed bundle from its own fetch. Null when the stored bundle came from the server, or this phone has not stored one. This is not `device_checked_at`. That column updates on a failed check too. |

Place `deviceBundleWrittenAt` after `deviceCheckedAt`. Place `ownerAccountIdText` after `signedOutOwned`. Both are nullable with no default. Append version 11 to `MIGRATIONS`. Do not edit versions 1 through 10. `LATEST_MIGRATION_VERSION` is the reduce that is already there; it becomes 11 once version 11 is in the list.

```sql
ALTER TABLE add_by_rss_feed ADD COLUMN owner_account_id_text TEXT;
ALTER TABLE add_by_rss_feed ADD COLUMN device_bundle_written_at INTEGER;
```

`migrations.test.ts` compares the SQL the runner executes. Update `expect(LATEST_MIGRATION_VERSION).toBe(10)` to 11. Update the newer-than message that names latest migration 10 so it names 11. Every expectation whose chain ends at `PRAGMA user_version = 10` now continues with the two `ALTER` statements and `PRAGMA user_version = 11`. A test whose subject is migration 10 alone stays on version 10.

On `MobileAddByRSSFeedRecord`, add optional `ownerAccountIdText?: string | null` and `deviceBundleWrittenAt?: number | null`. Undefined on a record being written means leave the stored column. `rowToRecord` always sets both from the row (null when the column is null). `buildAddByRssFeedRecord` does not set them.

## Who can see a row

`isAddByRssFeedHiddenInSession` takes `followed`, `ownerAccountIdText`, `sessionAccountIdText`, and `signedOutOwned`. Drop `isSignedIn`. The session account id is whatever `addByRssCredentialStore.currentAccountIdText` already returns inside `isSignedInSession`. Null means signed out.

- A non-null owner is hidden unless it equals `sessionAccountIdText`.
- Otherwise a listed-only row (`followed` false) is not hidden.
- Otherwise a signed-in session hides a `signedOutOwned` row.
- Signed out, an owner-null row is not hidden.

`sessionVisibleFeedsCondition` is the same rule in SQL. Signed out (`currentAccountIdText()` null): `owner_account_id_text IS NULL`. With every owner null, that is every existing row. Signed in as account A:

```sql
owner_account_id_text = A
OR (
  owner_account_id_text IS NULL
  AND (followed = 0 OR signed_out_owned = 0)
)
```

With every owner null, that is today's `followed = 0 OR signed_out_owned = 0`.

`listHiddenFeedUrls` matches the function. Signed out, it returns every row with a non-null owner. Signed in, it returns signed-out follows (`followed = 1 AND signed_out_owned = 1 AND owner IS NULL`) and rows whose owner is a different account. `listFeeds` already uses the session condition. `listAllFeeds` does not. `useAddByRssFeeds` signed-out branch paints `listAllFeeds` and returns before the hidden filter. Filter that branch with `listHiddenFeedUrls` before `showPartitioned`. The signed-in merge already does. Replace the comment that says signed out the phone's own feeds are the whole list: signed out, show the followed rows this session can see.

`listSignedOutFollowedFeeds` adds `owner_account_id_text IS NULL` to its `where`, signed in and signed out. `listFollowedOwnership` also selects `ownerAccountIdText`.

`planSignInOwnership` rows gain `ownerAccountIdText: string | null`. A non-null owner is neither claimed nor released. `addByRssLoginSettle.ts` passes the column through. The claim and release lists are otherwise unchanged.

## Follow writes

`addByRssFollowOwnershipValues` becomes:

```typescript
export type AddByRssFollowIntent =
  | { kind: 'leave' }
  | { kind: 'signed-out-follow' }
  | { kind: 'server-follow' }
  | { kind: 'phone-follow'; accountIdText: string };

export type AddByRssFollowOwnership =
  | { kind: 'skip' }
  | {
      kind: 'write';
      followedAt?: number;
      ownerAccountIdText: string | null;
      signedOutOwned: 0 | 1;
    };
```

Inputs also include `existingOwnerAccountIdText`, `existingSignedOutOwned`, `isNewFeed`, `isSignedIn`, `nowMs`, and `wasFollowed`. `followedAt` is present only when `kind` is `write` and the follow is starting (`isNewFeed` or not `wasFollowed`).

`kind: 'skip'` means the repository does not write the row. No other account rewrites a row that already has an owner. A signed-out add of a URL an account holds is a skip.

| Intent | Existing row | Result |
| --- | --- | --- |
| any | owner set, and the intent is not `phone-follow` for that same account | `skip` |
| `phone-follow` | owner is a different account, or `accountIdText` is empty | `skip` |
| `phone-follow` | owner null, `signedOutOwned` false, `wasFollowed` true | write owner null, `signedOutOwned` 0. A membership-era follow stays a server-pool row. |
| `phone-follow` | new, or signed-out, or owner is this account, or not previously followed | write owner = that account, `signedOutOwned` 0 |
| `server-follow` | owner null | write owner null, `signedOutOwned` 0 |
| `signed-out-follow` | owner null | write owner null, `signedOutOwned` 1 |
| `leave` | owner set to this readable value | write that same owner, `signedOutOwned` 0 |
| `leave` | owner null and `signedOutOwned` true | write owner null, `signedOutOwned` 1 |
| `leave` | owner null and not signed-out, or a new row while signed in | write owner null, `signedOutOwned` 0 |
| `leave` | new row while signed out | write owner null, `signedOutOwned` 1 |

`upsertFeed` takes an optional intent. When the caller omits it, pass `server-follow` while `isSignedInSession()` is true and `signed-out-follow` while signed out. `setFollowed(true)` uses that same default. Both load `ownerAccountIdText`, `signedOutOwned`, and `followed` from the existing row and pass those into the function. On `skip`, return without writing. On `write`, set those columns from the result. A write that does not follow the feed does not call the function, and it does not change `owner_account_id_text` or `device_bundle_written_at`. `setFollowed(false)` still sets `followed` to 0 and does not change the owner. `addSignedOutFeedStub` stays a signed-out stub (`signedOutOwned` 1, owner left null). Do not take the new columns from the record when they are undefined.

This plan does not pass `phone-follow` or `leave` from a screen. With both columns null, `skip` does not happen, and the session follow matches today's `signed_out_owned` write.

## Which bundle is newer

```typescript
export const shouldAdoptServerBundle = (params: {
  deviceBundleWrittenAtMs: number | null;
  serverUpdatedAtMs: number | null;
}): boolean => {
  if (params.deviceBundleWrittenAtMs === null) return true;
  if (params.serverUpdatedAtMs === null || !Number.isFinite(params.serverUpdatedAtMs)) {
    return false;
  }
  return params.serverUpdatedAtMs > params.deviceBundleWrittenAtMs;
};
```

No caller in this plan. A later plan uses it when a server refresh would replace `mapped_feed_json`.

## Tests for the pure functions

In `addByRssDevicePath.test.ts`, cover hide, skip, and adopt. Keep the existing session cases by passing `ownerAccountIdText: null` and `sessionAccountIdText: 'acct'` or null.

- Signed in, owner null, followed, `signedOutOwned`: hidden. Signed in, owner null, followed, not signed-out: shown. Listed-only, owner null: shown. Signed out, owner null, signed-out follow: shown.
- Owner `acct-a` is shown only when the session id is `acct-a`. It is hidden signed out and hidden for `acct-b`, whether or not the row is followed.
- `planSignInOwnership` ignores a row with an owner. A signed-out row the account also follows is still claimed. A server-pool row the account does not follow, followed before settle started, is still released.
- `phone-follow` for `acct-a` on a signed-out row writes owner `acct-a`. The same intent on a followed server-pool row writes owner null. The same intent on owner `acct-b` is `skip`. `leave` on owner `acct-a` writes `acct-a` again. `server-follow` on owner `acct-a` is `skip`. `signed-out-follow` on a null owner writes `signedOutOwned` 1.
- `shouldAdoptServerBundle`: null phone time adopts. Null or non-finite server time keeps the phone bundle. A greater server time adopts. An equal or smaller server time keeps the phone bundle.

## Rule

In `.cursor/rules/add-by-rss-data-contracts.mdc` item 3, name `owner_account_id_text` and `device_bundle_written_at` next to the existing device columns. `device_bundle_written_at` is this phone's bundle clock, not `device_checked_at`. A server refresh does not write `device_etag`, `device_last_modified`, `device_feed_hash`, or `device_checked_at`. `signed_out_owned = 1` still means the signed-out user follows the feed and no signed-in account has taken it. A non-null `owner_account_id_text` means that account follows the feed on this phone only.

Leave `accessTier.ts`, `accountTrust.ts`, string catalogs, picker screens, and `completeMobilePasswordLogin.ts` as they are. Do not cite a plan number or a row id in a comment.
