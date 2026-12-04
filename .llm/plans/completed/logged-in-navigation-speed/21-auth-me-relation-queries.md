**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 21 — `/auth/me` loads its relations without one wide join

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — "`/auth/me` gets cheaper without
changing its response shape".

## Rows

R28, R13, R16, R18, R23

## Runs after

none. Edits are disjoint from plan 20. The full speedup needs both: plan 20 makes
`AccountService.get` load once and pass caller options to every load. Both land in the same PR.

## Why

`AccountController.getLoggedInAccount` (`apps/api/src/controllers/account/account.ts`) loads the
account with `accountFullRelations` in one `findOne`. TypeORM's default `join` strategy joins every
relation in one SQL statement. Seven of those relations are one-to-many:
`account_following_channels`, `account_following_accounts`,
`account_following_add_by_rss_channels`, `account_following_playlists`,
`account_notification_channels` (with `account_notification_channel_types`),
`account_notification_persons`, and `account_settings_notification_types`. The result has one row
per combination, so the row count is the product of those list sizes. An account with 50 followed
podcasts, 20 notification channels with two types each, and 3 followed playlists already returns
about 12,000 wide rows that TypeORM collapses back into one entity. The cost grows with every
follow, which is why the investigation saw `/auth/me` at 137–212 ms against about 41 ms for the
401 path. The metaboost `sender_guid` lookup then runs after the load, in sequence.

## Change

In `getLoggedInAccount` only:

1. Pass `relationLoadStrategy: 'query'` with the relations:

   ```ts
   AccountController.accountService.get(account_id, {
     relations: accountFullRelations,
     relationLoadStrategy: 'query',
   });
   ```

   TypeORM 1.1.3 then loads the account row, then each relation in its own query. On Postgres
   these run one after another on one connection (`SelectQueryBuilder`, the `postgres` branch of
   the relation loader). The row count is the sum of the list sizes, not their product. This uses
   one pooled connection per request, not one per relation, so concurrent requests do not drain
   the read pool (TypeORM's Postgres default is 10 connections).

1. Start the metaboost lookup alongside the account load:

   ```ts
   const [data, sender_guid] = await Promise.all([
     AccountController.accountService.get(account_id, { … as above … }),
     AccountController.accountMetaboostService.getSenderGuidByAccountId(account_id),
   ]);
   ```

   Keep the `data === null` branch first (404 as now, `sender_guid` ignored), then the password
   strip, then `Object.assign(data, { sender_guid })` only when `sender_guid !== null`, then
   `handleReturnDataOrNotFound(res, accountToJson(data), 'Account')`. The order of those
   steps and the response are unchanged.

Leave `accountFullRelations`, `publicRelations`, `privateRelations`, the `ensureAuthenticated`
options (`skipMembershipStatus`, `skipTermsAcceptance`, `apiKeyAccess`), and the middleware in
`apps/api/src/lib/auth/index.ts` unchanged. Do not edit `packages/orm`; plan 20 owns
`AccountService.get`.

## What stays true (R16, R23)

- **The same keys and values.** The same relations load, through the same entity classes. No
  account entity has an eager relation, so nothing extra appears. `accountToJson`, the
  `account_credentials.password` strip, and `sender_guid` are unchanged.
- **Array order.** Neither strategy has an `ORDER BY` for these lists, so order was never part
  of the contract. Every reader in web and mobile uses `some`, `find`, `map` to ids, or `length`
  (`SubscribeButton.tsx`, `NotificationIconButton.tsx`, `ListChannelSettings.tsx`,
  `PersonNotificationSettings.tsx`, the Add by RSS headers, mobile `syncJobs.ts`,
  `accountRepository.ts`, `useChannelNotifications.ts`, `usePersonNotifications.ts`). Mobile
  stores the response unchanged in shape (**dto-changes-are-device-data-migrations** does not
  apply: no field changes).
- **Status codes.** 401, 403, and 404 paths are unchanged. An API key with `account` read still
  reaches the route.
- No OpenAPI, route, `apiKeyAccess`, or `api-key-routes-*` table change, because the method, path,
  auth, and response are the same.

## Measurement on a real account (operator, after deploy)

Local accounts have too few follows to show the join cost. After this set reaches alpha, paste
this into the browser console on `https://alpha.podcastdj.com` while logged in as the test
account, before and after the deploy:

```js
const times = [];
for (let i = 0; i < 11; i += 1) {
  const t0 = performance.now();
  await fetch('https://api-alpha.podcastdj.com/api/v2/auth/me', { credentials: 'include' });
  times.push(Math.round(performance.now() - t0));
}
times.sort((a, b) => a - b);
console.log({ median: times[5], times });
```

The baseline median is 137–212 ms, and about 41 ms for a 401 without the cookie. Expect most of
that gap to close. If the median stays above about 100 ms, the next step is to load the
one-to-many groups in parallel instead of in sequence. That would be a follow-up change, recorded
in this plan's final message, not an edit inside this plan.

## Files

apps/api/src/controllers/account/account.ts
apps/api/src/test/auth.test.ts
apps/api/src/test/auth-me-relations.integration.test.ts
release-notes/scratchpad.md

## Tests

- **Update** `apps/api/src/test/auth.test.ts` § `GET /auth/me`. Make `MockAccountService.get`
  forward its options to `getMock(id, options)`, and widen the hoisted `getMock` signature to
  match. Assert that the second `getMock` call (the controller's) receives
  `relationLoadStrategy: 'query'` and a `relations` object with `account_following_channels`.
  Keep the existing 200, password-stripped, and `sharable_status` assertions. Add a case where
  `getSenderGuidByAccountIdMock` resolves `'sender-guid-1'` and the body has
  `sender_guid: 'sender-guid-1'`. Add one where the controller's `get` resolves null and the
  response is 404.
- **New API integration test** `apps/api/src/test/auth-me-relations.integration.test.ts` (real
  stores via `startTestApp`; account creation, `seedShows`, `followSeeded`, and `insertPlaylist`
  patterns from `account-follow-limit.integration.test.ts`; notification channel and type
  inserts from `account-notification-person.integration.test.ts`). Seed one account with 3
  followed channels, 2 notification channels with 2 types each, and 1 followed playlist, then
  `GET /auth/me` with `authHeaders`. Assert:
  - status 200, `id_text` matches;
  - `account_following_channels` has exactly 3 entries with the seeded `channel_id`s (as a set);
  - `account_notification_channels` has exactly 2 entries, each with 2
    `account_notification_channel_types`;
  - `account_following_playlists` has exactly 1 entry;
  - `account_settings.account_settings_notification.account_settings_notification_types` has
    the 2 defaults;
  - `account_profile`, `account_membership_status.account_membership`,
    `account_settings.account_settings_playback`, and `account_credentials` are present, and
    `account_credentials.password` is absent;
  - `sender_guid` is a non-empty string (account creation writes `account_metaboost`).

## Release scratchpad

```markdown
## `/auth/me` answers faster for accounts with many follows

- Surfaces: api
- Change: `GET /auth/me` loads the account's follows, notification settings, and other lists with
  one query per list instead of one join across all of them, and looks up the MetaBoost sender id
  at the same time. The response is unchanged. The old join returned one row per combination of
  list entries, so its cost grew with every follow.
- Who notices: logged-in web visitors (every server-rendered page checks the session through
  `/auth/me`) and mobile users when the app refreshes the account
- Operator steps: none
```
