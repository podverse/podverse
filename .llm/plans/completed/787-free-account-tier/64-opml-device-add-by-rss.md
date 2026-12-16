**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R62

## Runs after

61-free-account-phone-parse.md

## Files

apps/mobile/src/lib/addByRss/opmlDeviceFeeds.ts
apps/mobile/src/lib/addByRss/opmlDeviceFeeds.test.ts
apps/mobile/src/hooks/useOpmlImport.ts

Files are disjoint from plans 62 and 63.

## Tests

New `apps/mobile/src/lib/addByRss/opmlDeviceFeeds.test.ts` for the two pure functions below. No API integration test, Playwright spec, or Maestro flow. The seeded end-to-end account is a Trial with a future expiry, so its parse path stays `'server'` and this hook does not phone-parse that import. Do not change the sample OPML or the end-to-end fixture. The hook is wiring around those functions.

## Release scratchpad

## OPML on a free account stores the other feeds on the phone

- Surfaces: mobile
- Change: An OPML import while the account cannot save Add by RSS on the server still follows directory podcasts. Feeds the server records as failed are parsed on the phone and kept there. The import still asks the person to sign in when they are signed out.
- Who notices: a person with a free or lapsed account who imports an OPML file on the phone.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What gets a phone parse

`selectOpmlFeedsForDeviceParse(report, phoneParse)` in `apps/mobile/src/lib/addByRss/opmlDeviceFeeds.ts` returns feed URLs in report order. When `phoneParse` is false, it returns an empty list. When `phoneParse` is true, it returns each result whose `outcome` is `failed` and whose `feedUrl` trims to a non-empty string. No cap.

It does not select `blocked`, `rate_limited`, `subscribed`, `already_subscribed`, `enqueued_indexed`, `follow_limit`, or `feed_limit_reached`. A membership import does not phone-parse `failed` rows. Those stay the server's result, including a directory-add the server refused for a Trial.

`applyOpmlDeviceAdds(report, storedFeedUrls)` returns a new report. For each `failed` result whose feed URL is in `storedFeedUrls`, set `outcome` to `added_by_rss`, omit `error`, decrement `totals.failed`, and increment `totals.addedByRss`. Leave `totals.total` as it is. A URL that was not stored stays `failed`.

Tests: `phoneParse` false yields no URLs. A mixed report yields only the `failed` URLs, in order, including a `failed` row that was an indexed directory-add refusal (the outcome is still `failed`; this function does not read why). Empty `feedUrl` is left out. Applying a stored set rewrites that row to `added_by_rss`, clears `error`, and moves one count from `failed` to `addedByRss`. A URL absent from the set stays `failed`.

## The import hook

`useOpmlImport` still requires `status === 'authenticated'` and still posts the whole file with `reqAccountOpmlImport`, then polls. Directory follows happen on that request. Do not send a trimmed file. Signed-out import stays `authentication.login_required`.

After the poll, when `finalReport.status` is not `'failed'`:

- `phoneParse` is true only when the loaded account is non-null and `resolveAddByRssParsePath(account, { isAuthenticated: true })` is `'device'`. A null snapshot does not phone-parse.
- For each URL from `selectOpmlFeedsForDeviceParse`, one at a time, `await addByRssRepository.parseNowOnDevice` with `{ followed: true }`. The auth context is the same access token, refresh token, and session setters the hook already uses.
- A stored follow is a row `getFeedByUrl` then shows with `followed !== false` and `ownerAccountIdText` equal to the session account id. Add that URL to the stored set.
- `blocked: 'other-account'`, a failed phone parse, a thrown fetch, or a row that is not followed: leave that URL out of the stored set and continue with the next URL. Do not fail the import the server already finished. Do not log another account's id.
- `setImportReport(applyOpmlDeviceAdds(finalReport, stored))` so `MoreOpmlScreen` shows the existing `settings.opml.outcome_added_by_rss` sentence. Do not edit `MoreOpmlScreen`. Do not add a catalog key. Do not patch the server report.

The spinner stays up until those phone parses finish. There is no new progress sentence. `requestSync('pull-to-refresh')` still runs afterward so directory follows reconcile. Phone-only rows are already local. This hook does not upload them.

Do not call `subscribeDirectoryChannel` or `reqAccountFollowAddByRSSChannel` from this hook. A `failed` URL is not a directory follow the server already made. The phone copy is Add by RSS, written by `parseNowOnDevice`.

Leave `completeMobilePasswordLogin.ts` and the OPML screen as they are. Do not cite a plan number or a row id in a comment.
