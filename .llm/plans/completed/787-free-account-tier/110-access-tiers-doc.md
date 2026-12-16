**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R6, R70, R71

## Runs after

10, 30, 31, 42, 51, 61, 80, 90

## Files

docs/proposals/mobile/_master-plan_/phase-2/details/700-access-tiers-and-membership-gating.md

## Tests

No unit test, API integration test, Playwright spec, or Maestro flow. This file is a proposal doc. Do not add a test to prove the sentences.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What this edit is

The detail is already marked done. Leave **Status**, the model line, the tier-definition table, the seam section, the Trial-versus-Premium section, the web parity list, and the verification block. Do not add a plan number, a row number, or a step number. Do not paste a queue banner sentence, a lapsed-gate sentence, or a never-member sentence. Those live in the catalogs. Describe what a person can do.

`subscribe_sync`, `follow_person`, `follow_playlist`, and `follow_account` are `account` (plan 10). A lapsed account is allowed. The acceptance line that a lapsed member can still subscribe stays. The sentences around it still say the opposite. Fix those.

## Summary paragraph

Replace the paragraph that starts "Tier assignments are fixed in" and ends with "is membership." Leave the link to `mobile-anonymous-vs-account-features`. The new paragraph:

Tier assignments are fixed in that rule. Anonymous: local subscribe, local list, filter, and sort, downloads, offline playback, local seen state, and unsubscribing. A signed-out person has no queue and no history. Account: cross-device seen state, synced channel subscribe, and following a person, a playlist, or another account. Those do not need a valid membership. Membership: queue and history sync, including now-playing handoff, remote playback control, and playback-position sync; notifications; auto-download; clip create and edit; playlist create, update, and add. Playlist view, delete, and like stay available, and clip delete stays available. A signed-in account that cannot sync the queue does not add queue or history rows. Rows already on the server can be opened, played, and removed. Add by RSS on a signed-out phone is anonymous: the phone parses, with no feed limit. A signed-in phone uses that same parse when the account cannot save Add by RSS on the server, stores those feeds for that account, and does not send them to the server. The website has no on-device parse. Add and refresh there stay membership, and feeds already saved stay visible. Directory Add by RSS stays Premium only.

## Lapsed membership

Replace the paragraph that starts "A lapsed member keeps a working app." through the paragraph that ends with "Web's refresh stays on the server parse (`AddByRSSListClient` / `ListChannelSettings`)."

A lapsed member keeps a working app. Anonymous and account capabilities keep working, including synced subscribe and the three follows. A membership-tier tap opens a renew dialog when the membership is expired, and an upgrade dialog when the signed-in account is not a member and is not expired. The dialog is on the tap. It is not a card on a usable screen.

On the phone, a lapsed account adds and refreshes Add by RSS with the phone parse, with no feed limit and no server job. Feeds added that way stay on the phone for that account. Feeds saved on the server while the account had a membership stay visible and refresh on the phone. On the website, that account does not add or refresh, and feeds already saved stay visible. `add_by_rss_add` and `add_by_rss_refresh` stay membership in the shared feature table. The phone parse does not call those keys.

Leave the "Renewal reminders appear at three points" paragraph, and add this after it:

Dismissing the expired notice hides it for seven days on that device or browser, then it returns. Dismissing the expiring-soon notice still lasts for that expiry only. The expired notice is the only control that opens the lapsed comparison, and the label is the catalog key `membership.lapsed_comparison.more_info`. The expiring-soon notice does not link there. Nothing else links there. The website page is `/membership/lapsed`, and only an expired account sees the table. The public free-versus-premium table stays.

Leave the "Expiry is never a notification" paragraph as it is.

## Acceptance criteria

Keep "A lapsed member can still browse, subscribe, filter, sort, download, and play". Replace the rest of that bullet ("and still sees previously added add-by-RSS feeds. They cannot add or refresh those feeds.") with: On the phone they can add and refresh Add by RSS. On the website they still see Add by RSS feeds already saved, and they do not add or refresh them.

Replace the bullet that starts "Renewal reminders render at the three points above" with:

Renewal reminders render at the three points above, and the bottom-chrome strip is dismissible. An expiring-soon dismissal is remembered against the expiry it was dismissed for. An expired dismissal hides the notice for seven days on that device or browser, then the notice returns. The expired notice is the only link to the lapsed comparison.

Add this bullet after that one:

Queue and history for a lapsed account do not gain new rows. Rows already on the server can be played and removed. A text banner stays at the top of queue and history, on the phone and on the website, while the person is signed in and queue sync is denied. That banner is the exception to showing a gate only on tap. It is not the expired-membership strip. It has no dismiss control and no comparison link. The string key is `features.queue.membership_banner`.

Replace the bullet "Web's `useMembershipGate` is refactored onto the shared resolver with no user-visible behavior change." with:

Web's `useMembershipGate` uses the shared resolver. Signed-out subscribe opens login. A signed-in account can subscribe and follow without a valid membership. A membership-tier tap opens renew when the membership is expired, and upgrade when the signed-in account is not a member and is not expired.

Leave the other acceptance bullets.

## Out of this plan

Do not edit the rule files, the skills, product code, or string catalogs. Plan 111 owns the feature rule. Plan 112 owns the expiry rule and the expiry skill. Do not put English gate or banner sentences in this doc.
