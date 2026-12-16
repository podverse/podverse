**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R7, R70

## Runs after

10, 42, 61, 62, 80, 83, 85, 90

## Files

.cursor/rules/mobile-anonymous-vs-account-features.mdc

## Tests

No unit test, API integration test, Playwright spec, or Maestro flow. This file is a Cursor rule. Do not add a test to prove the sentences.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What this edit is

One rule. Leave every section this plan does not name. Do not reflow tables you are not replacing. Do not mention a plan, a row number, or a step. Do not paste the queue banner sentence, the lapsed-gate sentence, or the never-member sentence. Name keys. The catalogs own the English.

Signing in must not remove a capability the person had while signed out. A free account is a signed-in account whose Trial or Premium has lapsed. No signup creates one directly. Every public signup still starts a Trial.

## Description and the gate test

In the frontmatter `description`, replace "server-side writes and jobs are the premium boundary" with "server-side writes and jobs are the membership boundary unless the tier table says account or anonymous".

Replace the blockquote under "The gate rule" with:

> If a feature requires a **server-side write** or a **server-side job that must run**, it is a **membership** feature unless the tier table assigns it to **anonymous** or **account**. Everything else works signed out.

Replace the sentence under the blockquote with: Apply that test before gating anything. A server write is not automatically membership. Synced subscribe and the three follows are account tier.

## Lapsed state

Under "Expired membership is degraded, never frozen", keep the opening line. Then:

- Anonymous and account capabilities keep working. Synced subscribe and following a person, a playlist, or an account are account tier, so a lapsed account keeps them.
- Membership-tier features are unavailable on tap. An expired membership opens the renew dialog. A signed-in account that is not a member and is not expired opens the upgrade dialog. Use the keys `useFeatureGate` and the website modal already call. Do not add a button key. Do not put the English in this rule.
- Keep the existing reminder bullet (natural moments, low frequency, not on every screen).
- Do not delete data the person created while the membership was valid. Do not delete queue or history rows already on the server. Do not delete phone-only Add by RSS rows.

Replace the paragraph that starts "Current lapsed behavior for add-by-RSS" with:

On the phone, a lapsed account adds and refreshes Add by RSS with the phone parse, with no feed limit and no server job. Feeds added that way are stored for that account. Feeds the server already has stay visible and refresh on the phone. On the website, a lapsed account does not add or refresh. Feeds already saved stay visible. The shared feed limit is not stated on the Add by RSS library screen. A signed-in account that can save feeds on the server learns the number from the at-limit refusal. The Trial limitations list does not state it.

Leave the "Expiry is surfaced in-app only" sentence and its link.

## Tier table

In "Tier assignments", edit the existing rows in place and add the rows this table has that are not there yet. Delete "**Add by RSS on mobile, signed out**" and "**Add by RSS while signed in, and Add by RSS on the website**" so the three Add by RSS rows below are the only Add by RSS rows. Leave local subscribe, unsubscribe, the local list, downloads, offline playback, local seen state, cross-device seen state, notifications, and auto-download as they stand, except the queue row, which this table replaces.

| Capability | Tier | Why |
| --- | --- | --- |
| **Subscribe — server-side follow** | Account | `subscribe_sync`. Needs an account. A valid membership is not required. Signed out on the phone stays the local row above. |
| **Follow a person, a playlist, or an account** | Account | `follow_person`, `follow_playlist`, `follow_account`. Same tier as synced subscribe. |
| **Queue and history sync** | Membership | `queue_history_sync`. Queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync. See the section below. Signing in does not give a free account a new queue. |
| **Add by RSS on the phone, signed out** | Anonymous | The phone parses the feed. No feed limit. No server job. |
| **Add by RSS on the phone when `add_by_rss_add` is not allowed** | Anonymous | The same phone parse and no feed limit, for a signed-in account that cannot save the feed on the server. The row's `owner_account_id_text` is that account. Hidden after sign-out, shown when that account signs in again, never sent to the server. A membership-era feed (owner null) stays visible and refreshes on the phone. Renewing does not upload an owner-set row. A server refresh never replaces an owner-set bundle. It replaces a membership-era phone bundle only when the server copy is newer. |
| **Add by RSS on the website, and on the phone when `add_by_rss_add` is allowed** | Membership | Server parse. The website cannot fetch another site's RSS. A free account on the website does not add or refresh. Feeds already saved stay visible. |
| **Directory Add by RSS** | Membership | Client floor is `directory_add_by_rss`. Premium only is `allowDirectoryAddByRSS` on the server. A Trial passes the client check and can still get a 403. |

`add_by_rss_add` and `add_by_rss_refresh` stay membership keys. The phone parse does not call them. The existing queue row is "**Queue and history**". Replace that row with "**Queue and history sync**" from the table above.

## Subscribing

Rename "Subscribing has three distinct behaviors" to "Subscribing". Replace that table with:

| User state | Behavior |
| --- | --- |
| Not signed in (mobile) | Subscribes **locally only**. Nothing syncs. |
| Signed in (mobile), with or without a valid membership | Subscribes and syncs to the account. |
| Not signed in (website) | Login dialog. The website has no local subscribe. |
| Signed in (website), with or without a valid membership | Subscribes and syncs to the account. |

Keep the paragraph that unsubscribing is never blocked. Delete the "Cannot subscribe" row. Do not leave a sentence that a signed-in invalid or expired membership cannot subscribe.

Replace the paragraphs that start "Local subscriptions are pushed to a server account at sign-up only." through "Sign-out clears the account's Add by RSS credentials and keeps the signed-out owner's." with:

Creating an account from the phone still uploads every local directory subscription and does not ask. Signing in to an account that already exists asks which of this phone's directory subscriptions to add. Every tier gets that ask, including a lapsed account. The cap is the account's `max_follows` from the server. Empty storage uses 500. A stored cap, including unlimited, is the server value. Room left is that cap minus follows already on the account (channel, playlist, account, and person). The person cannot select past the room. Unlimited starts with all of them selected. After the offer finishes, the account list replaces the local directory cache. Subscriptions they do not select are not kept as a separate hidden set. Sign-out keeps whatever that cache is then.

A second screen asks about signed-out Add by RSS feeds, with the same controls. Show it only when `add_by_rss_add` is allowed. A lapsed account skips it. The cap is the account's `max_add_by_rss_feeds`. Empty storage uses 100. Feeds left unselected, and every signed-out feed when the account is lapsed, stay on the phone and stay hidden while signed in.

Signing out does not delete local subscriptions or Add by RSS feed rows. Feeds the signed-out user followed, owner null, show again after sign-out and refresh on the phone. Feeds stored for an account stay on the phone, hidden until that account signs in again. Usernames and passwords for those account-owned feeds stay in SecureStore, keyed to that account. Usernames and passwords for feeds the account follows on the server are cleared on sign-out. Credentials saved while signed out stay. Switching the API host deletes every account credential, including the phone-only ones. Deleting the account deletes every secret for that account, including phone-only ones. The column and the clear rule are in `mobile-account-scoped-data`.

Keep the paragraph that queue, history, and per-channel seen state reconcile on sign-in, and that seen state takes the later timestamp. Add one sentence: a free account does not reconcile a queue, because queue sync stays membership. Seen state still reconciles.

## Queue, history, and the banner

Replace the section "Queue and history are signed-in only, and still work offline" from its heading through the signed-in / network table. Keep the later section "`authenticated` arrives before the account does" unchanged.

### Queue and history

A person with no account has no queue and no history. They keep one device-local last-playback snapshot (`pv_mobile_last_playback`), outside the account queue. Cold start restores that item paused into the mini player. The snapshot is cleared when the item finishes, and when a signed-in account that can sync the queue signs in. An account that cannot sync the queue keeps the snapshot. Sign-in does not replace the mini player with the account queue for that account. Sign-out leaves the snapshot alone. The website restores a member from the server queue. Do not copy that path onto the phone.

`queue_history_sync` is membership. It is queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync. The on-device snapshot and the on-device playback position are not that key.

A signed-in account that is denied `queue_history_sync` does not add queue or history rows, does not reorder, and does not mark as played. Mark as played on the full player stays the `queue_history_sync` check. The queue icon on the full player uses `gate="signed-in"`, so any signed-in account can open the queue. Signed out, that icon asks for an account.

Rows already on the server can be opened, played, and removed. Playing one does not insert a row. Remove uses the existing delete routes and is not gated. Add and reorder open the membership dialog.

`QueueHistoryMembershipBanner` is the exception to a tap-only gate. It is not `MembershipExpiredBanner`. Show it at the top of queue and history, above the chips, on the phone and on the website, when the person is signed in and `queue_history_sync` is denied. Hide it while the account snapshot is unknown, when signed out, and when queue sync is allowed. Text only. No dismiss control. No comparison link. One component on each surface. The string key is `features.queue.membership_banner`. Do not write that English in this rule. Do not add another persistent card for a different feature unless this rule names it.

| Signed in | Queue sync allowed | Network | Queue and history |
| --- | --- | --- | --- |
| No | No | Either | **None.** Last-playback snapshot only (not a queue). |
| Yes | No | Either | No new rows. Existing server rows can be seen, played, and removed. The banner above is shown. The on-device snapshot stays. |
| Yes | Yes | Yes | Local, writing through to the account. |
| Yes | Yes | No | Local, buffering meaningful events to sync on return. |

The question is not "is there a network?" A free account is signed in and still has no queue sync.

## Tap gate

In the Do list, replace the bullet that starts "Present gated features as an upgrade affordance" with:

- Present a gated feature as an upgrade or renew affordance, not a broken control (see **entitlement-gating-rollout**). On a usable screen, show the gate **when the user taps the action** (`openGate`), not as a persistent inline card. Queue and history are the exception named above: `QueueHistoryMembershipBanner` stays at the top of those screens.

## Open question

Replace "The rule says "premium"." and the rest of "Open per-feature question" with: Whether a new gated feature needs an account or a valid membership is a product decision. Ask. Do not copy the nearest row.

## Out of this plan

Do not edit `mobile-account-scoped-data.mdc` (plan 113), `no-membership-expiry-notifications.mdc`, the 700 doc, the skills, `add-by-rss-client-held-credentials.mdc`, product code, or string catalogs.
