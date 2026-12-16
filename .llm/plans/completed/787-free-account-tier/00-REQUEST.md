# Free account tier — request

Status: answered 2026-12-14. Ready for the planning run.

## Issue

[#787](https://github.com/podverse/podverse/issues/787) — Web and mobile: A free or lapsed account
keeps everything a signed-out user can do, syncs its library, and shows what renewing restores.

Related: [#786](https://github.com/podverse/podverse/issues/786) (boost payment methods) depends on
this set for its sign-in wording. Boosting will require sign-in with a free account allowed, so
lapsed users will stay signed in more often. [#386](https://github.com/podverse/podverse/issues/386)
(accounts with an extreme number of subscriptions or Add by RSS feeds) is adjacent and not part of
this set.

## Request

Plan only. Do not edit product code. Podverse repo, current branch, no worktree.

Goal: decide and plan what a signed-in Podverse account can do with no valid membership (a free
account, or a trial or Premium that lapsed), on web and mobile. Principle to test: signing in must
never make the app worse than staying signed out. Boosting (issue #786) will require sign-in with a
free account allowed, so lapsed users will stay signed in more often.

1. Run ./org-shared/llm/scripts/check-submodule.sh. Stop if it fails.

2. Read .cursor/rules/mobile-anonymous-vs-account-features.mdc,
docs/proposals/mobile/_master-plan_/phase-2/details/700-access-tiers-and-membership-gating.md,
packages/helpers/src/lib/accessTier.ts (FEATURE_REQUIRED_TIER), the API membership checks in
apps/api/src/lib/auth/index.ts and the routes that use them, and the entitlement-gating-rollout and
membership-expiry-ux-contract skills.

3. Build a table of every gated capability with four columns, for web and for mobile: signed out,
signed-in free or lapsed, trial, Premium. Mark every row where signed-in free or lapsed is worse
than signed out. Known ones: subscribe (subscribe_sync is membership, and signing in replaces local
subscriptions), Add by RSS add and refresh, queue and history. Also mark the contradiction: the doc
above says a lapsed member can still subscribe, but the rule table says they cannot.

4. Recommend a tier for each capability. A free account keeps everything a signed-out user can do.
Synced subscribe, unsubscribe, and seen state are cheap account features. Server jobs (Add by RSS
server parse, notifications, auto-download, clip authoring) stay membership. Also cover what happens
to existing data at lapse, on web where there is no signed-out subscribe, and how gates and renewal
prompts read.

5. Ask me the business questions with AskQuestion before writing plans. At least: is synced
subscribe free; queue and history for free accounts; Add by RSS feed limit for free accounts on the
phone; whether a free account is only lapsed or can also be created without a trial; server cost
limits.

6. Note that #786 depends on it for its sign-in wording. Put model routing in it: every
implementation prompt is Cursor Grok 4.7. Reasoning stays the level already written on that
prompt. Fast stays off.

it is critically important that as you write these plans, that you ask me for every individual
decision of what should work and what shouldn't work for logged in and non-logged in users. We want
to make sure the operator is aware and confirms of what behaviors are allowed under a free trial and
which behaviors are not.

## Model routing

This section overrides the abcplan § Split model rule. Spanning web and mobile is not a reason
for Opus here, because the operator answers below already settle the behavior.

**Planning run:** every step is **Cursor Grok 4.7**. That covers the split (high), every area
step (high), the review (medium), and the assembly (high). An area step whose area includes the
shared tier table, the API membership checks, or a data migration runs at **extra high**. No
planning step uses Opus.

**Implementation run:** every prompt is **Cursor Grok 4.7**, including the shared tier table,
the API membership checks, OPML import, and device or SQL migrations. Reasoning stays the level
already written on that prompt. Fast stays off. No implementation prompt uses Opus.

## Operator decisions rule for the planning run

The operator must confirm every behavior a signed-in free or lapsed account gets or loses. When a
plan needs a behavior the answers below do not settle, the step reports
`RUNNER-STATUS: BLOCKED — <question>` with the options and what each changes. Do not pick a
default for a tier, a limit, what a lapsed user sees, or what happens to their data.

## Operator answers

Round 1 (2026-12-14):

- **Can a free account be created without a trial?** Only lapsed. Every signup still starts a Trial.
- **Is synced subscribe free?** Operator: "This I may need help with. I do think that the user
  should be able to sync. They'll pull their subscriptions from the same remote source, but we
  don't want to support advanced features like listening on multiple devices at the same time. I
  need you to help use some discretion with determining these things. And ask me to confirm."
  (Confirmed in round 2.)
- **Follow limit for free accounts:** the same 500 as Trial and Premium.
- **Following a person, a playlist, or another account:** free account tier, same as subscribe.
- **Mobile sign-in to an existing account replaces the phone's local subscriptions:** offer to add
  the phone's local subscriptions to the account at sign-in, for every tier.
- **Queue, history, now-playing, playback position, mark as played:** Operator: "This I am not so
  sure about because Q History now playing and these features are one of our biggest selling points
  for free trial." (Settled in round 2.)
- **Server cost limits for a free account's queue and history:** same caps as Trial and Premium.
- **Add by RSS on the phone for a signed-in free or lapsed account:** use the phone parse like
  signed out, no feed limit, no server job.
- **Feeds added while signed out, which are hidden while signed in:** keep them hidden while signed
  in (today).
- **Server Add by RSS feeds added while the account had a membership, after a lapse:** stay
  visible. Mobile refreshes them on the phone. Web shows them read-only.
- **Web Add by RSS for free accounts:** membership only. Existing feeds are read-only.
- **Web signed out subscribe:** keep it. Web subscribe needs an account, and a free account can
  subscribe.
- **Playlists (create, edit, add items):** keep membership. View, delete, and like stay free.
- **Stay membership:** notifications (inbox and push), auto-download, clip create and edit (delete
  stays free), API key creation. Directory Add by RSS stays Premium only.
- **OPML import (skips the membership check today):** match the tiers. Directory follows follow the
  subscribe decision. Add by RSS entries follow the Add by RSS decision for that surface.
- **Listens and taste profile:** Operator: "Do not store listens. The taste profile stays readable,
  but we don't. We want to be very careful to remember that what is important is that we don't want
  trial or free users to have their taste affect the taste metrics that other people see. If that's
  not how it's already set up, that is important. The reason we want to make sure people have to
  pay to have their taste metrics affect other people's taste metrics is that it provides some sort
  of integrity verification that it's a real person and not a bot trying to manipulate our data to
  make things surface in recommendations that are unnaturally appearing there that are not really
  popular." Checked: it is already set up this way (see Orientation). Keep it a stated constraint
  with a test.
- **How gates read:** lapsed sees "membership expired, renew" with a Renew action. A never-member
  account sees "needs membership" with Upgrade. Shown when the user taps the action.
- **Renewal reminders:** Operator: "I think we want the lapse reminder to appear, but it should only
  show up once a week after they dismiss it on that device."
- **The 700 doc versus the rule table on lapsed subscribe:** whichever matches the subscribe answer.
  Fix the doc, the rule, and the tier table together.

Round 2 (2026-12-14):

- **Subscribe proposal** (library syncs: subscribe, unsubscribe, follows, seen state on every
  device; listening across devices stays membership: queue, history, now-playing handoff, remote
  "Playing on device" control, playback position sync): confirmed. Operator added: "make sure that
  if the user opens their queue or history, there is a banner that appears at the top that says it
  will resume working when you renew your premium membership or something like that that is
  appropriate to display. We do need to help clarify confusing behaviors for the user that if
  they're not getting the results they want from a feature, it's because they need to extend their
  premium membership."
- **Queue and history for a free account:** the same as signed out. Keep the last-playback resume
  and the local playback position on the device. No queue, no history, no mark as played.
- **Queue and history rows already on the server at lapse:** read-only. They can see and play from
  history and the queue, and remove items, but not add. Renew prompt on add.
- **Where a free account's new phone Add by RSS feeds live:** on this device, tied to the account.
  Hidden after sign-out, shown again on the next sign-in, never sent to the server.
- **Weekly reminder scope:** the mobile strip and the web toast, both weekly per device or browser.
- **Expiring-soon notice:** keep its per-expiry dismissal.
- **Boosting sign-in gate (#786):** generic "Log in to use this feature" (house rule) and no
  membership wording, because boosting is free account tier.

Round 3 (2026-12-14), settled in chat. Do not ask these again.

- **Now-playing posts** (`addClipToNowPlaying`, `addItemToNowPlaying`,
  `addItemAddByRSSToNowPlaying`, `addItemSoundbiteToNowPlaying`): allowed only when that item is
  already in the queue. A call that would insert a row returns 403 and inserts nothing.
- **Playback replay:** accepted only when every event updates or removes a row already in the
  queue. If any event would insert, return 403 and write nothing.
- **Active queue** (`update-is-active`): stays available. A lapsed account can switch which queue
  is active.
- **Password for a phone feed a free account added:** keep it in SecureStore, keyed to the account,
  and show it again at the next sign-in.
- **Device-only phone feeds after renewal:** they stay on the phone. Do not upload them.
- **Membership-era feed the phone refreshed during a lapse:** keep the phone copy until a server
  refresh is newer. Then the server copy replaces it.
- **Sign-in offer, local subscriptions, past the follow cap:** a picker. The cap is the account's
  `max_follows` from the server. Empty storage is 500. A stored tier or unlimited is whatever the
  server returns. Room left is that cap minus follows already on the account (channel, playlist,
  account, and person). The first subscriptions that fit start selected. The person cannot select
  past the room. A control at the top clears the selection, and the next tap selects the first ones
  that fit again. A counter shows how many more they can select. An unlimited account starts with
  all of them selected and has no cap.
- **Sign-in offer, signed-out Add by RSS:** a separate screen with the same controls. The cap is
  the account's `max_add_by_rss_feeds` from the server. Empty storage is 100. A stored tier,
  unlimited, or a different product default is whatever the server returns. Only an account that
  can save Add by RSS on the server sees the screen. A lapsed account skips it. Feeds left
  unselected, and all of them for a lapsed account, stay on the phone and stay hidden while signed
  in.
- **Queue and history banner:** on the phone and on the website, at the top of queue and history.
- **Lapsed comparison screen:** a table like the premium comparison, with columns "Expired
  membership" and "Active membership". Those headers may wrap onto two lines on a narrow phone.
  The only way in is a "More info" control on the in-app renew banner after expiration, on the
  phone and on the website. That is the banner, not a push and not email. The expiring-soon notice
  does not link to it. No other screen or page links to it. The website route stays a real page,
  and only a lapsed account sees the table. The point is to explain what still works after expiry
  and what renewing restores.

## Capability table (today, before this set)

⚠ marks a row where signed-in free or lapsed is worse than signed out. "Gate" means the control
opens the sign-in or renewal dialog on tap.

### Mobile

| Capability | Signed out | Free / lapsed | Trial | Premium | Decided tier |
|---|---|---|---|---|---|
| ⚠ Subscribe | Local only | Blocked (gate) | Synced | Synced | Free account, synced |
| ⚠ Local subscriptions at sign-in | Kept | Replaced by the account's list | Replaced | Replaced | Offer to add them to the account, every tier |
| Unsubscribe | Yes | Yes | Yes | Yes | Anonymous (unchanged) |
| Seen state | Local | Synced | Synced | Synced | Account (unchanged) |
| Follow person / playlist / account | No | No | Yes | Yes | Free account |
| ⚠ Queue / history / now-playing | No queue; last-playback resume | Writes refused; resume snapshot cleared at sign-in | Synced | Synced | Membership; free keeps signed-out resume; existing rows read-only with a banner |
| ⚠ Playback position | Local | Server write refused | Synced | Synced | Free keeps local position; sync is membership |
| Mark as played | Gate | Gate | Yes | Yes | Membership (unchanged) |
| ⚠ Add by RSS add | Phone parse, no limit | Blocked; signed-out feeds hidden | Server, 100 | Server, 100 | Free: phone parse, no limit, device-only, tied to the account |
| ⚠ Add by RSS refresh | Phone | Stops | Server, 5 manual per hour | Server, 20 manual per hour | Free: phone refresh, including server feeds from before the lapse |
| Add by RSS view existing | Yes | Yes | Yes | Yes | Anonymous (unchanged) |
| Directory Add by RSS | No | No | No | Yes | Premium only (unchanged) |
| Playlists create / add | No | No (view, delete, like OK) | Yes | Yes | Membership (unchanged) |
| Clip create / edit | No | No (delete OK) | Yes | Yes | Membership (unchanged) |
| Notifications | Gate | No | Yes | Yes | Membership (unchanged) |
| Auto-download | Gate | No | Placeholder | Placeholder | Membership (unchanged) |
| Downloads, offline playback | Yes | Yes | Yes | Yes | Anonymous (unchanged) |
| Listens stored | No | No | Own profile only | If `trackStats` | Unchanged; free never stored |
| OPML import | Local | Server follows allowed (gap) | Yes | Yes | Match the subscribe and Add by RSS tiers |
| Boost (#786) | Pay without sign-in today | — | — | — | Free account (#786 sets sign-in) |

### Web

| Capability | Signed out | Free / lapsed | Trial | Premium | Decided tier |
|---|---|---|---|---|---|
| Subscribe | Login modal | 403 renewal modal | Synced | Synced | Free account, synced |
| Unsubscribe | — | Yes | Yes | Yes | Unchanged |
| Follow person / playlist / account | Login | 403 | Yes | Yes | Free account |
| Queue / history | None | Writes refused | Yes | Yes | Membership; existing rows read-only with a banner |
| Add by RSS | None (a browser cannot fetch another site's RSS) | View only, no add or refresh | Yes | Yes | Membership; existing feeds read-only (unchanged) |
| Playlists, clips, notifications, API keys | Login | 403 | Yes | Yes | Membership (unchanged) |
| OPML import | Login | Server follows allowed (gap) | Yes | Yes | Match the tiers |

### Contradiction

The 700 detail doc's acceptance criteria say "A lapsed member can still browse, subscribe, filter,
sort, download, and play". The rule's "Subscribing has three distinct behaviors" table says a
signed-in invalid or expired membership "Cannot subscribe". `FEATURE_REQUIRED_TIER.subscribe_sync`
is `'membership'` and `followChannel` enforces membership. Resolution: subscribe becomes free account
tier, and the doc, the rule, and the tier table change together.

## Exceptions to existing rules this set must write

- `mobile-anonymous-vs-account-features` says to gate on tap and not with a persistent inline card
  on a usable screen. The operator asked for a banner at the top of the queue and history screens
  for a lapsed account. That is a deliberate exception, written into the rule.
- `no-membership-expiry-notifications`, `membership-expiry-ux-contract`, and
  `getMembershipExpiryDismissalKey` say an expired dismissal lasts for the session and returns on the
  next launch. The operator chose a weekly return per device or browser, on web and mobile. The
  helper, both surfaces, the skill, and the rule change together. Expiring-soon keeps its per-expiry
  key.
- `mobile-account-scoped-data` treats an account's Add by RSS data and credentials as cleared on
  sign-out. A free account's phone-parsed feeds are kept on the device, tied to the account, hidden
  after sign-out, and shown on the next sign-in. That is the "keyed by account" kind and needs an
  `account_id_text` scope. A password for one of those feeds stays in SecureStore, keyed to the
  account, and is shown again at the next sign-in.

## Open questions for the planning run

Round 3 settled the questions below except the sentences. Do not ask the settled ones again.

- Queue and history banner: phone and website.
- Feed password: keep in SecureStore, keyed to the account.
- Sign-in past the follow cap, and signed-out Add by RSS: the two pickers in round 3.
- Device-only phone feeds after renewal: they stay on the phone.
- Membership-era feed on renewal: phone copy until a server refresh is newer, then the server copy.
- Now-playing, playback replay, and the active-queue switch: round 3.
- Lapsed comparison screen: round 3.
- Copy for the queue and history banner, the lapsed gate, and the never-member gate. The operator
  should approve the sentences. Column headers and the More info label are already chosen.

## Review answers

### Review of the first planning pass

The operator kept every planned choice in `00-SUMMARY.md` under Decisions to review.

Two confirmations, quoted:

- "the queue and history banner uses \"You can play and remove what is already here. Adding resumes when you renew your Premium membership.\" for every signed-in account that cannot sync queue and history, including when both lists are empty."
- "A lapsed OPML import phone-parses every failed URL, including a Podcast Index feed that is not in the catalog; a Trial import leaves that feed failed; blocked and rate_limited stay refused."

Plan 62 also updates the Related bullet in `.cursor/rules/add-by-rss-client-held-credentials.mdc` that says account credentials clear on sign-out, so it matches phone-only passwords staying for that account. No other plan changes.

## Glossary

- "Q History" means queue and history.
- "Noster" or "NWC" is Nostr Wallet Connect, from #786 and #770.
- "Free account" here means a signed-in account whose Trial or Premium lapsed. No signup creates
  one directly.

## Orientation

Facts checked on 2026-12-14:

- `packages/helpers/src/lib/accessTier.ts`: `FEATURE_REQUIRED_TIER`, `accessTierFromMembership` (a
  lapsed member resolves to `account`), and `evaluateFeatureAccess`.
- `apps/api/src/lib/auth/index.ts`: `passesAccountGates` checks terms, then membership, then the
  capability. Membership is enforced unless the route passes `skipMembershipStatus: true`. An API key
  always enforces membership.
- Routes that enforce membership today: `followChannel`, `followChannelsBulk`, `followPerson`,
  `followPlaylist`, `followAccount`, and `addOrUpdateRSSChannel` in `apps/api/src/controllers/account/`.
  Also every queue add and now-playing write in `apps/api/src/controllers/queue/`,
  `replayPlaybackEvents`, `accountPlayback`, playlist create, update, and add, clip create and
  update, Add by RSS parse, device registration (FCM, UnifiedPush, web push),
  `accountDeviceAutoDownload`, API key create, and stats listen and open.
- Routes that skip membership today: unfollow and `unfollowBulk`, subscribed lists, seen state,
  queue and history reads, `promoteFirstUpcomingToNowPlaying`, `updateIsActiveQueue`, playlist
  likes, deletes, OPML export and import, the taste profile, notification reads, and settings.
- OPML gap: `apps/api/src/controllers/account/accountOpmlImport.ts` skips membership.
  `packages/mq/src/functions/mq/rss/processOpmlImport.ts` follows channels
  (`AccountFollowingChannelService`) and adds Add by RSS feeds
  (`AccountFollowingAddByRSSChannelService`).
- `packages/orm/src/services/account/account.ts`: account creation sets
  `AccountMembershipEnum.Trial` and starts the trial.
- `packages/helpers/src/lib/accountTrust.ts`: Trial and Premium share `DEFAULT_MAX_ADD_BY_RSS_FEEDS`
  (100) and `DEFAULT_MAX_FOLLOWS` (500). Manual refreshes are 5 per hour for Trial and 20 for
  Premium. Only Premium has `allowDirectoryAddByRSS` and `trackStats`.
- Taste integrity is already in place: `membershipCountsTowardPopularity` requires Premium with
  `trackStats` on. An expired account never reaches the listen writer. Similarity filters on
  `stats_taste_profile.influences_shared_taste` (rule `taste-profile-shared-influence`).
- Mobile gate call sites: `useAccessTier` and `useFeatureGate` in `apps/mobile/src/membership/`.
  `subscribe_sync` is evaluated in `PodcastDetailScreen`, `AlbumDetailScreen`, `ArtistDetailScreen`,
  and `FullPlayerScreen`. `queue_history_sync` is evaluated in `FullPlayerScreen` (mark as played)
  and `PlaylistDetailScreen`. `add_by_rss_add` is evaluated in `useAddToPlaylist` and
  `LibraryPlaylistsScreen`.
- Mobile last-playback snapshot: `apps/mobile/src/lib/playback/lastPlaybackStorage.ts`
  (`pv_mobile_last_playback`). The rule says sign-in clears it.
- Web gates: `apps/web/src/hooks/useMembershipGate.ts`,
  `apps/web/src/utils/membership/modalForMembership403.tsx`,
  `apps/web/src/components/Media/Header/SubscribeButton.tsx`, and
  `apps/web/src/utils/addByRSS/backgroundRefresh.ts`.
- Expiry helpers: `getMembershipExpiryNotice` and `getMembershipExpiryDismissalKey` in
  `@podverse/helpers`. Mobile `MembershipExpiredBanner`, web `MembershipExpirationToast`.
- Rules and docs to change together: `.cursor/rules/mobile-anonymous-vs-account-features.mdc`,
  `.cursor/rules/mobile-account-scoped-data.mdc`, `.cursor/rules/no-membership-expiry-notifications.mdc`,
  `docs/proposals/mobile/_master-plan_/phase-2/details/700-access-tiers-and-membership-gating.md`,
  and the skills `membership-expiry-ux-contract` and `entitlement-gating-rollout`.
