**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R44

## Runs after

10, 27, 50

## Files

apps/web/src/utils/addByRSS/backgroundRefresh.ts
apps/web/src/utils/addByRSS/backgroundRefresh.test.ts
apps/web/src/hooks/useAddByRSSAddFeedFlow.ts
apps/web/src/components/AddByRSS/List/AddByRSSListClient.tsx
apps/web/src/components/AddByRSS/List/AddByRSSLivestreamsPageClient.tsx
apps/web/src/components/AddByRSS/List/AddByRSSIndexedItemsPageClient.tsx
apps/web/src/components/AddByRSS/List/AddByRSSArtistsPageClient.tsx
apps/web/src/app/add-by-rss/podcast/AddByRSSPodcastPageDetailClient.tsx
apps/web/src/app/add-by-rss/album/AddByRSSAlbumPageClient.tsx
apps/web/e2e/add-by-rss-lapsed.spec.ts

## Tests

Update `backgroundRefresh.test.ts`. Add `apps/web/e2e/add-by-rss-lapsed.spec.ts`. No API integration test. No Maestro flow. Plan 27 locks the server parse routes.

## Release scratchpad

## Website Add by RSS stays readable after membership ends

- Surfaces: web
- Change: A signed-in account without a valid membership still sees Add by RSS feeds already on the account. Adding a feed and refreshing feeds open the membership dialog and do not start a server parse. The background refresh syncs the list and does not parse.
- Who notices: a signed-in person whose Trial or Premium has lapsed, on the website's Add by RSS pages.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## View stays

Plan 10 leaves `add_by_rss_view` at `anonymous` and `add_by_rss_add` / `add_by_rss_refresh` at `membership`. Plan 27 leaves server parse and `addOrUpdateRSSChannel` on membership, and leaves `removeRSSChannel` available.

Do not hide the library, a feed page, or the Refresh Feeds button. Do not disable the button. A lapsed account learns by tapping.

`loadFeeds` / `syncAddByRSSFollowStubs` stay. That is how existing feeds show up. Do not gate the stub sync.

`handleRemoveFeed` on the credentials page stays. Removing a feed is already allowed. Do not call `blockUnlessFeature` there.

`handleSaveAndCheck` in `AddByRSSCredentialsPageClient.tsx` stays as it is. It saves credentials on this browser and then queues a parse. A refused parse still hits `tryHandleMembershipGateError`, which plan 50 turns into the shared dialog. Do not add a pre-check that would skip the local save. Do not edit that file.

## Background refresh

In `runAddByRSSBackgroundRefresh`, keep the stub sync. Move the `evaluateFeatureAccess('add_by_rss_refresh', …)` check to before `enqueueAddByRSSFirstParses`. When it is not allowed, return after the stub sync. Do not first-parse and do not call `runAddByRSSParseAll`.

Rewrite the function comment so a signed-in account without that feature syncs stubs only. Do not describe the old first-parse exception.

`backgroundRefresh.test.ts`: the case "first-parses for an account without membership but skips the full refresh" becomes: stubs are synced, `enqueueAddByRSSFirstParses` is not called, `runAddByRSSParseAll` is not called. Add the same expectation for an account whose `membership_expires_at` is in the past and whose `account_membership_id` is 1. The member cases stay.

## Tap to add or refresh

Use `blockUnlessFeature` from plan 50. Signed-out checks stay first and still open the login dialog they open today (`setModalAuthLogin` or `setModalLoginRequired`). Then, when the block returns true, return before any parse or follow POST.

- `useAddByRSSAddFeedFlow` `addFeed`: after the signed-out return, `blockUnlessFeature('add_by_rss_add')`. This covers `/add-by-rss/add` and the remote-feed page. Do not edit those pages.
- `handleCheckForUpdates` in `AddByRSSListClient`, `AddByRSSLivestreamsPageClient`, `AddByRSSIndexedItemsPageClient`, and `AddByRSSArtistsPageClient`: after the signed-out return, `blockUnlessFeature('add_by_rss_refresh')`, before `runAddByRSSParseAll`.
- `handleRefreshFeed` in `AddByRSSPodcastPageDetailClient` and `AddByRSSAlbumPageClient`: same check, before `enqueueAddByRSSParseWithStoredCredentials`.

Do not pass `directory_add_by_rss`. That feature context stays on `PodcastIndexFeedInfo`, which this plan does not edit. A Trial member still passes `blockUnlessFeature` and can still get the server 403.

Keep the existing `tryHandleMembershipGateError` catches for a 403 that still arrives (hourly limit, feed limit, a Trial directory refusal).

## Playwright

`apps/web/e2e/add-by-rss-lapsed.spec.ts`. Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password.

- Open `/add-by-rss`. The page renders (heading or the Refresh Feeds button). Click `Refresh Feeds`. The dialog name is `Membership Expired`. No POST to a path ending in `/account/add-by-rss/parse` or `/account/add-by-rss/parse/all`. `capturePageLoad` with `scrollToElement` the dialog.
- Open `/add-by-rss/add`. Fill the feed URL with `https://example.com/lapsed-feed.xml`. Submit `Add Feed`. The same dialog is visible. No POST to a path ending in `/account/follow/add-by-rss-channel`. `capturePageLoad` with `scrollToElement` the dialog.

Do not seed a feed. The buttons are enough.

## Out of this plan

Do not edit mobile Add by RSS, the API, string catalogs, or the credentials page. A browser still cannot parse a feed while signed out. That login dialog stays.
