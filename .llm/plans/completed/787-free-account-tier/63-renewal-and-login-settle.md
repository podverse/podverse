**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R42, R43, R74, R75

## Runs after

61-free-account-phone-parse.md

## Files

apps/mobile/src/lib/addByRss/domain.ts
apps/mobile/src/lib/addByRss/domain.test.ts
apps/mobile/src/data/repositories/addByRssDevicePath.ts
apps/mobile/src/data/repositories/addByRssDevicePath.test.ts
apps/mobile/src/data/repositories/addByRssRepository.ts
apps/mobile/src/data/repositories/addByRssLoginSettle.ts

## Tests

`signedOutFeedUrlsToUpload` is covered in `apps/mobile/src/data/repositories/addByRssDevicePath.test.ts`. `pollAddByRssParseStatus` already has cases in `apps/mobile/src/lib/addByRss/domain.test.ts`. Extend those cases so a terminal status copies `updatedAt` from the entry, and the `pending` return uses null. No API integration test, Playwright spec, or Maestro flow. Do not add a picker screen test. The picker is another area. The adopt decision is `shouldAdoptServerBundle`, already tested in plan 60.

## Release scratchpad

## Renewed membership does not upload phone-only feeds

- Surfaces: mobile
- Change: When a membership is valid again, feeds the phone kept for that account stay on the phone and are not uploaded. A feed saved during the membership keeps the copy this phone parsed until a server refresh is newer than that copy.
- Who notices: a person whose membership lapsed, who added or refreshed Add by RSS on the phone, and whose membership is valid again.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Server time on the poll

`AddByRSSParseCacheEntry.updatedAt` is already on the parse-status payload. `AddByRssPollResult` does not copy it. Add optional `updatedAt?: string | null` so existing device-parse results and partial object literals stay valid. `pollAddByRssParseStatus` sets it on both returns. A terminal status (`parsed`, `not_modified`, `failed`) copies `statusResponse.updatedAt` when it is a string, and null otherwise. The `pending` return at the bottom of the function sets null. `ParseStatusPayload` in `domain.ts` is that entry. Do not add a timestamp to the follow DTO. The follow list has no parse time.

`serverUpdatedAtMs` is `Date.parse` of that string. A non-finite parse is null.

## When a server refresh replaces the bundle

`shouldAdoptServerBundle` from plan 60 is the comparison. `device_checked_at` is not the clock.

`applyRefreshResult`:

- Owner non-null: do not replace `mapped_feed_json`, title, image, or episodes. Do not clear the owner. Do not clear `device_bundle_written_at`. Apply credential status the same way the null-bundle branch already does. Do not record a refresh failure. Return false. The phone copy is kept on purpose.
- Mapped feed null: today's branch. Do not clear `device_bundle_written_at`.
- Mapped feed non-null and `shouldAdoptServerBundle` is false: same as the owner-set case. Keep the phone bundle and its clock.
- Mapped feed non-null and the function returns true: replace the bundle as today, then set `device_bundle_written_at` to null. The upsert uses `leave` from plan 61, so this write does not stamp an owner and does not clear one that a skip already refused. An adopted row is server-sourced again.

`parseNow` stores a server bundle. When `storeInteractiveParseResult` writes a non-null mapped feed for that path, set `device_bundle_written_at` to null. `parseNowOnDevice` keeps plan 61's `Date.now()` write. Never pass both the clock set and the clock clear on one write.

A membership-era row has a null owner. Its phone time stays null until a device parse stores a bundle, so a server refresh still replaces it. After a lapse, plan 61's phone refresh sets the clock. After renewal, a server refresh replaces that bundle only when the cache `updatedAt` is strictly greater.

## What login uploads

`runAddByRssLoginSettle` does not upload phone-only rows. Plan 60's `planSignInOwnership` already leaves them out of claim and release. Do not add an upload of `owner_account_id_text` rows here. Existing-account sign-in still does not upload signed-out feeds.

Export `saveSignedOutAddByRssFeedsToAccount(context, account, feedUrls, credentials: 'copy' | 'move')` from `addByRssLoginSettle.ts`.

`signedOutFeedUrlsToUpload` lives in `addByRssDevicePath.ts`, next to `planSignInOwnership`. It keeps a URL only when the stored row has `signedOutOwned` true and `ownerAccountIdText` null. Any other URL is left out. Rows are `{ feedUrl, ownerAccountIdText, signedOutOwned }`. Tests: a signed-out owner-null URL is kept; an owner-scoped URL is left out; a server-pool URL (`signedOutOwned` false) is left out; a URL with no row is left out.

The function:

- When `evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed` is false, return `{ saved: [], stopped: false }` and make no HTTP request. A lapsed account, including a caller that passes every signed-out URL, uploads nothing.
- Otherwise follow only `signedOutFeedUrlsToUpload`. The request body matches `carrySignedOutFeedsIntoNewAccount`: `reqAccountFollowAddByRSSChannel` with `feed_url`, `image_url: null`, `title`, and `requires_credentials` when the row needs them. A non-null `directory_channel` still calls `promoteFollowedDirectoryChannel`. Use `classifySignupCarryFollowError` the same way. `skip` continues. `stop` breaks and returns `stopped: true` after the credential settle for URLs already saved.
- On the saved URLs, `'move'` calls `settleSignedOutCredentialsAtSignUp` (signed-out pair deleted). `'copy'` calls `copySignedOutAddByRssCredentialsToAccount` (signed-out pair stays). Then `setSignedOutOwned(saved, false)`.

`carrySignedOutFeedsIntoNewAccount` keeps the limit fetch, `planAddByRssSignupCarry`, and the remove-past-limit loop. It calls `saveSignedOutAddByRssFeedsToAccount` with the save list and `'move'`. Signup behavior stays: a new account is a Trial, so the add is allowed, and credentials of saved feeds move. The shared function does not apply a feed limit. The caller passes the URLs.

`runAddByRssLoginSettle` does not call the new function. Area H calls it with `'copy'` and only the signed-out URLs the person selects, and only when `add_by_rss_add` is allowed. This plan does not add that call and does not edit a picker.

Leave `markAddByRssLoginSettle` and `completeMobilePasswordLogin.ts` as they are. The marker still means the next Add by RSS refresh settles the phone.

Comment on `saveSignedOutAddByRssFeedsToAccount`, in the file's own words: an existing account's sign-in does not upload signed-out feeds. This function uploads the URLs a caller passes, and only those that are still the signed-out user's. A feed this account keeps only on the phone is not one of them.

`accountMatchFeeds` already skips owner rows in plan 61. Do not add a second filter. Do not edit `syncJobs.ts` in this plan.

Leave string catalogs and picker screens as they are. Do not cite a plan number or a row id in a comment.
