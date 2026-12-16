**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R40, R41, R42, R43, R45

## Runs after

60-add-by-rss-owner-column.md

## Files

apps/mobile/src/lib/addByRss/parsePath.ts
apps/mobile/src/lib/addByRss/parsePath.test.ts
apps/mobile/src/lib/addByRss/credentials.ts
apps/mobile/src/lib/addByRss/credentials.test.ts
apps/mobile/src/data/repositories/addByRssRepository.ts
apps/mobile/src/data/repositories/addByRssPromotion.ts
apps/mobile/src/hooks/useAddByRssFeeds.ts
apps/mobile/src/hooks/useAddByRssAddFlow.ts
apps/mobile/src/screens/rss/useAddByRssCredentialsForm.ts
apps/mobile/src/screens/home/addByRss/useAddByRssFeedCheck.ts
apps/mobile/src/screens/home/AddByRssHomeDetailScreen.tsx
apps/mobile/src/sync/syncJobs.ts
apps/mobile/src/sync/addByRssSignedInRefresh.ts
.cursor/rules/mobile-react-native.mdc
.cursor/rules/add-by-rss-client-held-credentials.mdc

## Tests

Update `apps/mobile/src/lib/addByRss/parsePath.test.ts` and the write-owner cases in `apps/mobile/src/lib/addByRss/credentials.test.ts` as specified below. The ownership table itself is already tested in plan 60. No API integration test, Playwright spec, or new Maestro flow. The existing add-by-rss Maestro flow stays the path for an account that can save on the server. A free account's phone parse is the same policy as the signed-out parse, covered by the unit tests. `add_by_rss_view` stays anonymous, so this plan does not add a screen gate.

## Release scratchpad

## Free account Add by RSS stays on the phone

- Surfaces: mobile
- Change: A signed-in account whose Trial or Premium has lapsed can add and refresh Add by RSS on the phone. There is no feed limit and no server parse. Those feeds stay on the phone. They are hidden after sign-out and show again when that same account signs in. Feeds followed while signed out stay hidden while an account is signed in. Feeds saved while the account had a valid membership stay visible and refresh on the phone. They are not turned into phone-only feeds.
- Who notices: a person using the phone with a free account, or with a lapsed Trial or Premium.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## When the phone parses

`resolveAddByRssParsePath` in `apps/mobile/src/lib/addByRss/parsePath.ts`:

- Account null and not authenticated: `'device'`.
- Account null and authenticated: `'server'`. The snapshot is still loading. Do not fetch the feed host.
- Account loaded and `evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed`: `'server'`.
- Account loaded and that call is not allowed: `'device'`.

A future Trial or Premium stays on the server. A past expiry, and an account with no membership status, parse on the phone. Do not read `allowDirectoryAddByRSS`, `max_add_by_rss_feeds`, or `add_by_rss_refresh` here. Do not edit `accessTier.ts` or `accountTrust.ts`.

`resolveDeviceAccountIdForPhoneFollow({ accountIdText, serverAddAllowed })` lives in the same file. It returns `accountIdText` only when that id is non-empty and `serverAddAllowed` is false. Otherwise it returns null. The phone-follow path is the only caller.

Replace the comment that says a signed-in account parses on the server whatever its membership. Say that a loaded account parses on the phone when it cannot save Add by RSS on the server.

`parsePath.test.ts` today expects every loaded account to be `'server'`. Split that case. Future Trial and future Premium stay `'server'`. `makeAccount()` with no status, and Premium with `PAST`, are `'device'`. Keep the signed-out case and the authenticated null-snapshot case.

Screens that already call `evaluateFeature('add_by_rss_add')` only when `parsePath === 'server'` need no new gate. That list is `useAddByRssAddFlow`, `AddByRssRootScreen.handleAddPress`, `useAddByRssCredentialsForm`, `useAddByRssFeedCheck`, and `AddByRssHomeDetailScreen.handleSubscribe`. Leave `LibraryPlaylistsScreen` and `useAddToPlaylist` as they are. Those call `add_by_rss_add` for playlist create, which stays membership.

## What a phone follow writes

Plan 60's ownership function is the writer. This plan chooses the intent.

| Call | Intent |
| --- | --- |
| `useAddByRssFeeds` merge `upsertFeed` | `leave`. A list reload must not stamp an owner onto a server-pool row and must not clear an owner. |
| `parseNow` (server) when the caller passes `followed: true` | `server-follow` |
| `parseNowOnDevice` when the caller passes `followed: true` and `resolveDeviceAccountIdForPhoneFollow` returns an id | `phone-follow` for that id |
| `parseNowOnDevice` when the caller passes `followed: true` and that function returns null | `signed-out-follow` |
| `setFollowed(true)` from `AddByRssHomeDetailScreen` when `parsePath === 'device'` and the phone account id is set | `phone-follow` |
| `setFollowed(true)` from that screen when the phone account id is null | `signed-out-follow` |
| `ensureLocalFeedFromFollow` | `server-follow` |
| `applyRefreshResult` | `leave`. It still passes `followed: true` and still replaces the bundle. `leave` keeps an owner a server ticket must not clear. Plan 63 decides whether that bundle is replaced. |
| `refreshFeedOnDevice` | no ownership call. It does not pass `followed`. |
| `addSignedOutFeedStub` and the v4 carryover | unchanged signed-out stubs |

`upsertFeed`'s optional intent is how a caller overrides the session default from plan 60. `storeInteractiveParseResult` takes that same intent and passes it through only when `options.followed` is set. `setFollowed` gains the intent argument. Both `setFollowed(true)` call sites pass it. On `skip`, `setFollowed` writes nothing and returns `'skipped'`. `AddByRssHomeDetailScreen.handleSubscribe` returns without `homeFeedRefresh.notify` and without `errors.generic`.

`parseNowOnDevice` checks the intent before any host fetch. On `skip`, and when `isFeedHiddenInSession` is true, it returns `{ blocked: 'other-account', requestId: null, result: null }` and does not fetch. `parseNowByPath` passes `blocked` through. Do not log the owner account id.

`useAddByRssAddFlow` checks `blocked` before it saves credentials and before it clears the form. On `blocked`, return with the form still filled, without `onNotice`, and without `onAfterAdd`. `useAddByRssCredentialsForm` and `useAddByRssFeedCheck` check `blocked` before they read `result`. On `blocked`, return without `onSaved`, without a notice, and without an error-log line. There is no new catalog key. The directory-match branch that runs when `parsePath !== 'server'` and there are no credentials stays. It still calls `findMatches` and `subscribeDirectoryChannel`. It does not call `reqAccountFollowAddByRSSChannel`.

When a `phone-follow` write sets an owner on a row that was `signedOutOwned`, call `copySignedOutAddByRssCredentialsToAccount` for that one URL. That copy fills the account only when the account has no pair, and it leaves the signed-out pair in place.

A device parse that stores a non-null mapped feed sets `device_bundle_written_at` to `Date.now()` in that same successful write. `refreshFeedOnDevice` and `parseNowOnDevice` both do this. Do not set it when the fetch fails or the feed is unchanged. Do not set it from `parseNow`, from a list merge, or from `applyRefreshResult`. Do not clear it in this plan.

## Credential owner for the save

`resolveAddByRssCredentialWriteOwner`:

- Non-empty account id: that account, for `'device'` and for `'server'`.
- `'device'` and no account id: `SIGNED_OUT_CREDENTIAL_OWNER` (`signed-out-device`).
- `'server'` and no account id: null. The snapshot is still loading, so the caller saves nothing.

Update the test that says a device path with an account id writes `signed-out-device`. That pair now writes the account id. The signed-out device path still writes `signed-out-device`. The server path with a null account still returns null.

The add flow's credential save stays where it is, after the blocked check. A free account's typed username and password are stored under that account. Sign-out retention is the next plan. Do not change `clearAccountCredentials` here.

In `.cursor/rules/add-by-rss-client-held-credentials.mdc`, replace the sentence that the device parse exists only while signed out. The device parse exists only on mobile. A signed-out phone uses it. A signed-in phone uses it when `add_by_rss_add` is not allowed. A membership account keeps the server parse. The website keeps the server parse. Do not add a web device parse. Leave the sign-out sentences for the next plan.

## Refresh

`createAddByRssDeviceParseJob` in `apps/mobile/src/sync/syncJobs.ts` returns without fetching when `readAddByRssParsePath` is `'server'`, and when `isFeedHiddenInSession(feedUrl)` is true. A thrown snapshot read is treated as `'server'` (do not fetch). A signed-out session and a loaded account on the device path both call `refreshFeedOnDevice`. A membership session still returns without fetching. Keep the listed-feed follow-up and the auto-download enqueue that already run after a device fetch.

`createAddByRssRefreshJob`: leave the signed-out branch and the `termsBlocksAccountSync` return. After `runSignedInAddByRssRefresh` returns, when `evaluateFeatureAccess('add_by_rss_refresh', deriveMembershipState(account)).allowed` is false, enqueue `createAddByRssDeviceParseJob` for `listDeviceRefreshFeedUrls({ nowMs: Date.now(), priority })`. That list is already the session-visible followed feeds, with the same 15-minute background window and the same user priority that always runs. Do not also call `requestRefreshAll`. When refresh is allowed, keep today's server path only (`requestRefreshAll` and `createAddByRssParseJob`). Do not call `fetchAccountAddByRssFeedLimit` on the phone path. There is no feed cap.

`runSignedInAddByRssRefresh` still converts directory matches before the membership check. `accountMatchFeeds` skips a feed whose `ownerAccountIdText` is non-null, so a phone-only feed is not sent to `findMatches` or `convertAccountFeed`. `convertAccountFeed` returns without `reqAccountAddByRSSConvertToChannel` when the stored row's owner is non-null. Do not add a `promoteLocally` call for those rows. A phone-only feed stays Add by RSS. Membership-era rows (owner null) still convert the way they do today.

`useAddByRssFeeds.removeFeed`: load the row with `getFeedByUrl`. When `ownerAccountIdText` is non-null, do not call `reqAccountUnfollowAddByRSSChannel`. Unfollow locally and do not set `errors.generic` for that skipped request. A server-pool row still calls the unfollow route.

Keep the signed-out hidden filter from plan 60 in `useAddByRssFeeds`. This plan's edit there is `removeFeed` and the merge intent.

## Comments and the mobile rule

In `syncJobs.ts`, replace the comment that a signed-in session never parses on the phone. A session that can refresh on the server never parses on the phone. A signed-in session that cannot refresh on the server fetches the feeds this session shows.

In `refreshFeedOnDevice`'s comment, drop "Only the signed-out device refresh calls it." The device refresh also runs for a signed-in account that cannot refresh on the server.

`.cursor/rules/mobile-react-native.mdc` Add-by-RSS sentence: a signed-in account that can save Add by RSS on the server uses server parse and poll. A signed-out phone, and a signed-in phone that cannot save Add by RSS on the server, parse through `podverse-partytime/core` only. Keep the rest of that bullet (parser-mapping, and the packages that must not be imported).

Leave string catalogs, picker screens, `completeMobilePasswordLogin.ts`, area K's account-data rules, and the playlist `add_by_rss_add` gates as they are. Do not cite a plan number or a row id in a comment.
