**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R47, R59, R60, R61, R81, R84

## Runs after

none

## Files

packages/mq/src/functions/mq/rss/processOpmlImport.ts
packages/mq/src/functions/mq/rss/processOpmlImport.test.ts
apps/api/src/controllers/account/accountOpmlImport.ts
apps/workers/src/commands/mq/rss/runOpmlImport.integration.test.ts

## Tests

Update `packages/mq/src/functions/mq/rss/processOpmlImport.test.ts`. `apps/api/src/test/opml-import.test.ts` must still pass for an account with a valid membership. `apps/workers/src/commands/mq/rss/runOpmlImport.integration.test.ts` uses a Premium account with a future expiry and a covering `billing_membership_grant`, so its indexed feed stays `enqueued_indexed`. No Playwright spec or Maestro flow. Do not edit web or mobile OPML screens.

## Release scratchpad

## OPML import follows subscribe and Add by RSS

- Surfaces: api
- Change: A signed-in account can still start an OPML import without a valid membership. Feeds that already match a directory channel are followed. A feed that is not in the catalog is saved as Add by RSS, or sent to the directory-add job, only when that account would be allowed to do the same thing on the matching HTTP route. A feed that is refused is recorded as `failed` on that import. The import request itself still returns.
- Who notices: a signed-in person whose Trial or Premium has lapsed, when they import an OPML file.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## HTTP route

`AccountOpmlImportController.enqueueImport` and `getImportStatus` stay `skipMembershipStatus: true`. A session without a valid membership can start an import and read its status. Do not answer `403` for the whole file.

`verifyApiKeyAndMembership` still forces membership for a key. Do not change `apps/api/src/lib/auth/index.ts`. Do not change `accountOpmlExport.ts`.

The per-feed rules run inside `processOpmlImportJob`, including the fixture path in `enqueueImport` that calls it directly when `config.e2e.fixturesEnabled` is on. Do not trust a membership flag on the queue message. Load the account in the worker.

## Per feed

Load `account_membership_status` and `account_membership` once per job. Use `hasValidMembership` from `@podverse/helpers` before any capability. Resolve entitlements with `resolveAccountEntitlements` from `@podverse/helpers` and `BillingPriceCatalogService.resolveProductMembershipCapDefaults` from `@podverse/orm`, including stored overrides, the same inputs `getAccountEntitlements` in `apps/api/src/lib/accountEntitlements.ts` uses. Do not import `apps/api`. If `hasValidMembership` is false, ignore a stored `allow_directory_add_by_rss` override.

Keep the existing outcome union. A refused feed is `failed`. Leave `error` unset so the screen keeps the existing failed sentence. Do not add an outcome, a helper message, or a catalog key.

1. Feed URL already belongs to a directory channel (`existingFeed.channel.id_text`). This is a directory follow (R60). Call `followChannel` for any signed-in account, including a lapsed one. The follow limit still applies (`follow_limit`). Do not enqueue a parse and do not create a notification row. This path does not seed taste today. Do not add seeding.

2. Not in the catalog, Podcast Index id admitted (`enqueued_indexed` today). This is the same job as `MQController.rssAddToOnDemandMQ(OnDemandParserEventType.ADD)`, which requires `ACCOUNT_ENTITLEMENT_CAPABILITY.allowDirectoryAddByRSS` (R47). Require `hasValidMembership` and that capability. Trial's default is false, so a Trial account is refused unless a stored override grants it. On refusal: do not call `addPendingFollow` or `mqRSSAdd`. Outcome `failed`.

3. Otherwise Add by RSS (`added_by_rss` today). This matches `addOrUpdateRSSChannel`, which requires a valid membership and does not require the directory-add capability (R61, R81). Require `hasValidMembership`. On refusal: do not call `addOrUpdateRSSChannel` or `mqAddByRSSAdd`. Outcome `failed`.

`already_subscribed` stays a no-op for both directory follows and Add by RSS feeds the account already has. Do not start a refresh.

Blocked feeds, the hourly budget, and the feed-limit and follow-limit outcomes stay as they are.

## Fixture sync path

Mobile and web E2E import through `enqueueImport` with `config.e2e.fixturesEnabled`, which calls `processOpmlImportJob` in process. The seeded E2E account is Trial (`account_membership_id` 1) with a future expiry. The sample OPML expects `enqueued_indexed` for the `e2e-directory` URL and `added_by_rss` for the other.

Add by RSS stays membership-checked on that path. Trial has a valid membership, so `added_by_rss` still happens.

Directory add is the one the parse route already skips under fixtures (`accountAddByRSSParse.ts` sets `requiredCapability` to `undefined` when `config.e2e.fixturesEnabled`). Add `enforceDirectoryAddCapability` on `ProcessOpmlImportJobParams`, default `true`. `enqueueImport` passes `false` only inside the existing `config.e2e.fixturesEnabled` branch, next to `enqueueDownstreamJobs: false`. The production MQ worker does not pass it, so the default stays on. When the flag is false and membership is valid, the indexed branch may still `enqueued_indexed` without `allowDirectoryAddByRSS`. When membership is missing, that branch is still `failed`.

## Tests

In `processOpmlImport.test.ts`, mock the account load and cover:

- No valid membership, existing channel: `subscribed`, `followChannel` called, no pending follow, no Add by RSS save.
- No valid membership, indexed id: `failed`, `addPendingFollow` not called, `mqRSSAdd` not called.
- No valid membership, unindexed URL: `failed`, `addOrUpdateRSSChannel` not called, `mqAddByRSSAdd` not called.
- Valid Trial without the directory-add capability, indexed id, flag default: `failed`.
- Valid Premium with the capability, indexed id: `enqueued_indexed`.
- Valid Trial, unindexed URL: `added_by_rss`.
- Flag false, valid Trial, indexed id: `enqueued_indexed`.
- Already-saved Add by RSS URL and no membership: `already_subscribed`, no parse enqueue.

Do not change the outcome union tests that a member account already satisfies. The worker integration account is Premium, with `membership_expires_at` thirty days ahead and an `admin` grant over that same window. Do not add a lapsed account to the E2E seed.
