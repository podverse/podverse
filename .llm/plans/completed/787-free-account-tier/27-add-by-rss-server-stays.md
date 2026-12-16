**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R47, R81, R84

## Runs after

25

## Files

apps/api/src/test/account-follows-notifications.test.ts
apps/api/src/test/external-services-and-meta.test.ts

## Tests

Add the expired-session Add by RSS follow case in `account-follows-notifications.test.ts` under `POST /follow/add-by-rss-channel`. Add the on-demand cases in `external-services-and-meta.test.ts` beside the existing `POST /rss/add/on-demand` member `201`. No controller edits. No Playwright spec or Maestro flow. Do not edit `packages/mq`. Plan 22 owns the OPML worker. Do not create a new test file.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change `skipMembershipStatus` or `requiredCapability`.

Server Add by RSS parse stays membership:

- `AccountAddByRSSParseController.enqueueParse`, `enqueueParseAll`, and `getParseStatus` stay `skipMembershipStatus: false`. The fixture branch that sets `requiredCapability` to `undefined` when `config.e2e.fixturesEnabled` stays. Do not remove it.

Saving a server feed stays membership:

- `AccountFollowingAddByRSSChannelController.addOrUpdateRSSChannel` stays `skipMembershipStatus: false`.
- `getAddByRSSFeedLimit` stays `false`. It reads `entitlements`, which the gate sets only when membership is checked.
- `removeRSSChannel` stays `true`.

Reads of an existing server feed stay available. Do not require membership on `accountAddByRSSRemoteItem.ts`, `accountAddByRSSConvert.ts`, or `accountAddByRSSChaptersTranscript.ts`.

Directory Add by RSS stays Premium only on the HTTP route:

- `MQController.rssAddToOnDemandMQ` in `apps/api/src/controllers/mq/mq.ts`. `type === 'add'` keeps `requiredCapability: ACCOUNT_ENTITLEMENT_CAPABILITY.allowDirectoryAddByRSS` and `skipMembershipStatus: false`. Refresh keeps `maxManualRefreshesPerHour` and `skipMembershipStatus: false`.

`directoryChannelForAdd` inside `addOrUpdateRSSChannel` follows a directory channel after the membership gate has already passed. Do not bypass that gate for a URL that matches a directory channel. A lapsed account does not add a server feed and does not pick up a directory follow from this route. Directory follow for a lapsed account is `followChannel` (plan 20) and the OPML directory branch (plan 22).

## Tests

- Expired session, `POST /follow/add-by-rss-channel` with `feed_url` `https://example.com/feed.xml`: `403` `membership_expired`, `addOrUpdateRSSChannel` not called.
- Expired session, `POST /mq/rss/add/on-demand`: `403` `membership_expired`, `mqRSSAdd` not called.
- Valid Trial without `allowDirectoryAddByRSS`, same on-demand add: `403` `feature_not_available_for_account_type` if that case is not already in `external-services-and-meta.test.ts`. Do not change the existing member `201`.
- `removeRSSChannel` with an expired session: the status the member case already expects.
