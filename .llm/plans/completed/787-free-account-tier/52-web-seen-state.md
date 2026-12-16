**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R83

## Runs after

10

## Files

apps/web/e2e/channel-seen-lapsed.spec.ts

## Tests

Add `apps/web/e2e/channel-seen-lapsed.spec.ts`. No API integration test. No Maestro flow. Channel-seen routes already use `skipMembershipStatus: true` in `apps/api/src/controllers/account/accountChannelSeen.ts`. Do not edit that controller.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Seen stays an account write

Plan 10 leaves `seen_state_sync` at `account`. A signed-in account marks a channel seen with or without a valid membership. Signed out does not post.

`ChannelSeenPageView` and `AddByRssSeenPageView` already post when `loggedInAccount` is set and swallow a failed write. Do not add `useMembershipGate`, `blockUnlessMember`, or `blockUnlessFeature` to either file. Do not edit them unless you find a membership check. Today there is none.

## Playwright

Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password.

Open `/podcast/e2ePodChnl001`. Expect one POST whose path ends with `/account/channel-seen/mark` and whose status is ok. The membership dialog is not visible. `capturePageLoad` with `scrollToElement` the page heading.

Do not assert badge copy. The mark is the contract.

## Out of this plan

Do not edit string catalogs, the membership modal, or queue pages. Mark as played is queue membership and is not this row.
