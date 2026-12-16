# Free account tier — summary

Models and run order for the implementation set are written at Assemble. This file is the
planning ledger. Request, operator answers, and the capability tables: `00-REQUEST.md`.

Issue: [#787](https://github.com/podverse/podverse/issues/787). Related, not built here:
[#786](https://github.com/podverse/podverse/issues/786) (boost sign-in wording, R64) and
[#386](https://github.com/podverse/podverse/issues/386) (extreme subscription counts; out of scope).

No planning step uses Opus. An area step is Cursor Grok 4.7 high, or extra high when its area
includes the shared tier table, the API membership checks, or a data migration.

Every implementation prompt is Cursor Grok 4.7. Reasoning stays the level already written on
that prompt. Fast stays off. No implementation prompt uses Opus.

## Requirement ledger

Rows quote `00-REQUEST.md`. "(all areas)" rows are constraints every plan honors and lists under
`## Rows` when it touches them. Open rows are not decided in planning: the owning step writes the
plans that do not depend on them, then reports `RUNNER-STATUS: BLOCKED` with the options.

- **R1** (all areas) "signing in must never make the app worse than staying signed out." — Plan: every plan
- **R2** (all areas) "A free account keeps everything a signed-out user can do." — Plan: every plan
- **R3** (all areas) "Do not pick a default for a tier, a limit, what a lapsed user sees, or what happens to their data." — Plan: every plan
- **R4** (area A) "Only lapsed. Every signup still starts a Trial." — Plan: 10
- **R5** (area A) "subscribe becomes free account tier" in the tier table ("the doc, the rule, and the tier table change together" — the table is this row; the doc is R6; the rule is R7). — Plan: 10
- **R6** (area K) "The 700 detail doc's acceptance criteria say 'A lapsed member can still browse, subscribe, filter, sort, download, and play'." Fix that doc so it matches the subscribe answer. — Plan: 110
- **R7** (area K) The rule table says a signed-in invalid or expired membership "Cannot subscribe". Fix that rule so it matches the subscribe answer. — Plan: 111
- **R8** (area A) "Follow limit for free accounts: the same 500 as Trial and Premium." — Plan: 11
- **R9** (area A) "Following a person, a playlist, or another account: free account tier, same as subscribe." The tier keys live here. Mobile call sites are R10. Web call sites are R11. — Plan: 10, 43
- **R10** (area H) Mobile "Follow person / playlist / account" is "Free account". — Plan: 81
- **R11** (area E) Web "Follow person / playlist / account" is "Free account". — Plan: 51
- **R12** (area H) Mobile "Subscribe" is "Free account, synced". — Plan: 80
- **R13** (area E) "Web signed out subscribe: keep it. Web subscribe needs an account, and a free account can subscribe." — Plan: 51
- **R14** (area H) "offer to add the phone's local subscriptions to the account at sign-in, for every tier." — Plan: 85
- **R15** (area H) Sign-in past the follow cap is a picker. The cap is the account's `max_follows` from the server (empty storage is 500; a stored tier or unlimited is the server value). Room left is that cap minus follows already on the account. The first ones that fit start selected. They cannot select past the room. A top control clears the selection, and the next tap selects the first ones that fit. A counter shows how many more they can select. Unlimited starts with all selected. Signed-out Add by RSS is a separate screen with the same controls and `max_add_by_rss_feeds` (empty storage is 100). Only an account that can save Add by RSS on the server sees it. A lapsed account skips it. Unselected feeds, and all of them for a lapsed account, stay on the phone and stay hidden while signed in. — Plan: 84, 85
- **R16** (area H) Mobile "Unsubscribe" is "Anonymous (unchanged)". — Plan: 80
- **R17** (area E) Web "Unsubscribe" is "Unchanged". — Plan: 51
- **R18** (area H) Mobile "Seen state" is "Account (unchanged)". "seen state on every device" for the phone. — Plan: 82
- **R19** (area A) "listening across devices stays membership": queue sync, in the tier table. — Plan: 10
- **R20** (area A) "listening across devices stays membership": history sync, in the tier table. — Plan: 10
- **R21** (area A) "listening across devices stays membership": "now-playing handoff", in the tier table. — Plan: 10
- **R22** (area A) "listening across devices stays membership": "remote \"Playing on device\" control", in the tier table. — Plan: 10
- **R23** (area A) "listening across devices stays membership": "playback position sync", in the tier table. — Plan: 10
- **R24** (area D) "Queue and history for a free account: the same as signed out." — Plan: 41, 42
- **R25** (area D) "No queue" for a free account. — Plan: 41, 42
- **R26** (area D) "no history" for a free account. — Plan: 41, 42
- **R27** (area D) "no mark as played" for a free account. "Mark as played" is "Membership (unchanged)". — Plan: 42
- **R28** (area D) "Keep the last-playback resume" on the device. — Plan: 40
- **R29** (area D) "the local playback position on the device." Sync stays membership (R23). — Plan: 40, 41
- **R30** (area D) "if the user opens their queue or history, there is a banner that appears at the top" on mobile. The same banner is on web (R31). — Plan: 42
- **R31** (area I) The queue and history banner is on the website as well as the phone, at the top of queue and history. Do not write the sentence (R67). — Plan: 90
- **R32** (area B) A free account may "not add" to queue or history. Server adds stay membership. — Plan: 21
- **R33** (area B) A free account may "remove items" from queue and history already on the server. — Plan: 21
- **R34** (area D) On mobile they can "see and play from history and the queue" rows already on the server. — Plan: 42, 83
- **R35** (area D) On mobile they can "remove items" from those rows. — Plan: 42
- **R36** (area D) "Renew prompt on add" on mobile. — Plan: 42
- **R37** (area I) Web "Queue / history" is "Membership; existing rows read-only". "Writes refused". — Plan: 90, 91, 92
- **R38** (area I) "Renew prompt on add" on web. — Plan: 91
- **R39** (area A) "Server cost limits for a free account's queue and history: same caps as Trial and Premium." Free accounts do not add (R25, R26, R32). The caps for Trial and Premium do not change. — Plan: 11
- **R40** (area F) "Add by RSS on the phone for a signed-in free or lapsed account: use the phone parse like signed out, no feed limit, no server job." — Plan: 61
- **R41** (area F) "on this device, tied to the account. Hidden after sign-out, shown again on the next sign-in, never sent to the server." — Plan: 60, 61
- **R42** (area F) "Feeds added while signed out, which are hidden while signed in: keep them hidden while signed in (today)." — Plan: 60, 61, 63
- **R43** (area F) "Server Add by RSS feeds added while the account had a membership, after a lapse: stay visible. Mobile refreshes them on the phone." — Plan: 61, 63
- **R44** (area E) "Web Add by RSS for free accounts: membership only. Existing feeds are read-only." "Web shows them read-only." — Plan: 53
- **R45** (area F) Mobile "Add by RSS view existing" is "Anonymous (unchanged)". — Plan: 60, 61
- **R46** (area A) "Directory Add by RSS stays Premium only" in the tier table. — Plan: 10, 11
- **R47** (area B) "Directory Add by RSS stays Premium only" on the API capability flag. — Plan: 22, 27
- **R48** (area G) Mobile "Playlists create / add" is "Membership (unchanged)". "View, delete, and like stay free." — Plan: 43, 71
- **R49** (area E) Web playlists: "keep membership. View, delete, and like stay free." — Plan: 54
- **R50** (area G) Mobile "Clip create / edit" is "Membership (unchanged)". "delete stays free". — Plan: 72
- **R51** (area E) Web clips: create and edit stay membership; "delete stays free". — Plan: 55
- **R52** (area G) Mobile "Notifications" is "Membership (unchanged)". — Plan: 73
- **R53** (area E) Web notifications stay membership. — Plan: 56
- **R54** (area G) Mobile "Auto-download" is "Membership (unchanged)". — Plan: 74
- **R55** (area B) "API key creation" stays membership on the API. — Plan: 28
- **R56** (area E) Web "API keys" stay membership. — Plan: 57
- **R57** (area G) Mobile "Downloads, offline playback" is "Anonymous (unchanged)". — Plan: 75
- **R58** (area A) "Do not store listens. The taste profile stays readable". Free and trial must not affect taste metrics other people see. "Keep it a stated constraint with a test." — Plan: 11
- **R59** (area B) "OPML import (skips the membership check today): match the tiers." — Plan: 22
- **R60** (area B) "Directory follows follow the subscribe decision." Server OPML follows are free account tier. — Plan: 22
- **R61** (area B) "Add by RSS entries follow the Add by RSS decision for that surface." Server OPML Add by RSS entries stay membership. — Plan: 22
- **R62** (area F) "Add by RSS entries follow the Add by RSS decision for that surface." On the phone, OPML Add by RSS entries follow R40 and R41. — Plan: 64
- **R63** (area E) Web OPML import "Match the tiers" on the page that calls the server. — Plan: 58
- **R64** (area J) "generic \"Log in to use this feature\" (house rule) and no membership wording, because boosting is free account tier." This set does not build boosting. #786 uses this sentence. — Plan: 100
- **R65** (area E) Web gates: "lapsed sees \"membership expired, renew\" with a Renew action. A never-member account sees \"needs membership\" with Upgrade. Shown when the user taps the action." The sentences themselves are R67. — Plan: 50
- **R66** (area G) Mobile gates: the same dialog and action as R65, shown on tap. The sentences themselves are R67. — Plan: 70
- **R67** (area J, open) "Copy for the queue and history banner, the lapsed gate, and the never-member gate. The operator should approve the sentences." The lapsed comparison headers are "Expired membership" and "Active membership", and the banner link is "More info" (R86). Those three labels are decided. Propose the rest, then BLOCK. — Plan: 100
- **R68** (area C) "the lapse reminder" "once a week after they dismiss it on that device." "the mobile strip and the web toast, both weekly per device or browser." — Plan: 30
- **R69** (area C) "Expiring-soon notice: keep its per-expiry dismissal." — Plan: 30
- **R70** (area K) The queue and history banner "is a deliberate exception" to gating on tap with no persistent card, "written into the rule." — Plan: 110, 111
- **R71** (area K) The weekly return "changes" "the skill, and the rule" together with the helper. "Expiring-soon keeps its per-expiry key." — Plan: 110, 112
- **R72** (area K) Phone-parsed feeds "need an account_id_text scope" in `mobile-account-scoped-data`. Credentials stay R73. — Plan: 113
- **R73** (area F) A password for a feed a free account added on the phone stays in SecureStore, keyed to the account, and is shown again at the next sign-in. — Plan: 62
- **R74** (area F) On renewal, the free account's device-only phone Add by RSS feeds stay on the phone. Do not upload them. — Plan: 63
- **R75** (area F) On renewal, the phone copy of a membership-era feed stays until a server refresh is newer. Then the server copy replaces it. — Plan: 63
- **R76** (area B) "followChannel, followChannelsBulk, followPerson, followPlaylist, followAccount" allow a free account. Subscribe and follow stop enforcing membership. — Plan: 20
- **R77** (area B) Playlist "create, update, and add" stay membership. "likes, deletes" stay free. — Plan: 23
- **R78** (area B) "clip create and update" stay membership. Clip delete stays free. — Plan: 24
- **R79** (area B) "device registration (FCM, UnifiedPush, web push)" stays membership. — Plan: 25
- **R80** (area B) "accountDeviceAutoDownload" stays membership. — Plan: 26
- **R81** (area B) "Add by RSS parse" on the server stays membership. — Plan: 22, 27
- **R82** (area B) "stats listen and open" stay as they are today. Free accounts still do not store listens (R58). — Plan: 29
- **R83** (area E) "seen state on every device" on web. Seen sync stays account tier. — Plan: 52
- **R84** (area B) "Server jobs (Add by RSS server parse, notifications, auto-download, clip authoring) stay membership." — Plan: 20, 22, 24, 25, 26, 27
- **R85** (areas B and D) Playing an existing queue or history row is allowed (R34). A server write that only starts playback of an existing row stays available. A write that adds a new row stays membership (R32). Now-playing posts are allowed only when that item is already in the queue. A call that would insert returns 403 and inserts nothing. Playback replay is accepted only when every event updates or removes an existing row. If any event would insert, return 403 and write nothing. `update-is-active` stays available. Area B owns the route. Area D owns the phone. — Plan: 21, 41
- **R86** (area C) A lapsed comparison screen, like the premium comparison, with columns "Expired membership" and "Active membership". Headers may wrap onto two lines on a narrow phone. The only way in is "More info" on the in-app renew banner after expiration, on the phone and on the website. Not a push, not email, and not on the expiring-soon notice. No other link. The website route is a real page, and only a lapsed account sees the table. It explains what still works after expiry and what renewing restores. Do not replace the public free-versus-premium table. — Plan: 31

## Areas

File boundaries are exclusive. A step edits only the files its area owns. Shared call sites are
named on the later step.

### Area A — Shared tier table

- **Rows:** R4, R5, R8, R9, R19, R20, R21, R22, R23, R39, R46, R58 (and R1, R2, R3).
- **Plan number block:** 10–19.
- **Wave:** 1 (step 02). **Depends on:** no other area.
- **Starts from:** `packages/helpers/src/lib/accessTier.ts` (`GatedFeature`, `FEATURE_REQUIRED_TIER`, `evaluateFeatureAccess`, `accessTierFromMembership`); `packages/helpers/src/lib/accountTrust.ts` (follow cap, Add by RSS cap, `membershipCountsTowardPopularity`, `trackStats`); account creation in `packages/orm/src/services/account/account.ts` (Trial on signup — confirm, do not add a signup that skips Trial).
- **Owns:** those helper files and their unit tests. Map R19–R23 onto existing keys where one key already covers them. Add a key only when a row has none.
- **Does not edit:** API routes, clients, rules, docs, string catalogs.
- **Shares:** none by file. Areas E, G, and H consume the keys this area sets. Area B does not call `evaluateFeatureAccess`; it uses `skipMembershipStatus`. Both follow the request's tiers.

### Area B — API membership checks and OPML

- **Rows:** R32, R33, R47, R55, R59, R60, R61, R76, R77, R78, R79, R80, R81, R82, R84, R85 (and R1, R2, R3). R85 is the server half of playback: a write that only starts playback of an existing row stays available.
- **Plan number block:** 20–29.
- **Wave:** 1 (step 03). **Depends on:** no other area.
- **Starts from:** `apps/api/src/lib/auth/index.ts` (`passesAccountGates`, `skipMembershipStatus`); follow and Add by RSS controllers under `apps/api/src/controllers/account/`; queue controllers under `apps/api/src/controllers/queue/`; `apps/api/src/controllers/account/accountOpmlImport.ts`; `packages/mq/src/functions/mq/rss/processOpmlImport.ts`.
- **Owns:** those API and worker files and their tests. Playlist, clip, notification registration, auto-download, API key, and stats routes the request lists.
- **Does not edit:** `accessTier.ts`, `accountTrust.ts`, clients, rules, docs, string catalogs.
- **R85 is decided.** Now-playing posts and playback replay allow an existing row only. An insert returns 403 and writes nothing. `update-is-active` stays available. Do not block on those routes. Notification inbox reads that already skip membership stay as they are (R1, R2).

### Area C — Weekly lapse reminder

- **Rows:** R68, R69, R86 (and R1, R2, R3).
- **Plan number block:** 30–39.
- **Wave:** 1 (step 04). **Depends on:** no other area.
- **Starts from:** `getMembershipExpiryDismissalKey` and `getMembershipExpiryNotice` in `packages/helpers/src/lib/accountMembership.ts`; `apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`; `apps/web/src/components/Toast/MembershipExpirationToast.tsx`; `apps/web/src/components/Banner/MembershipExpiredBanner.tsx`. The public comparison table is `packages/helpers/src/lib/membershipFeatureComparison.ts`. Read it. Do not replace it.
- **Owns:** the dismissal helper, those three surfaces, and the lapsed comparison screen on the phone and on the website (R86). Weekly for the expired notice, per device or browser. Expiring-soon keeps the per-expiry key. "More info" on the expired banner is the only link to the screen. The columns are "Expired membership" and "Active membership". Only a lapsed account sees the table.
- **Does not edit:** the queue/history banner, the rule, the skill, string catalogs (name the existing keys; area J owns new sentences). Do not change the public free-versus-premium table.

### Area D — Mobile queue, history, and playback

- **Rows:** R24, R25, R26, R27, R28, R29, R30, R34, R35, R36, R85 (and R1, R2, R3).
- **Plan number block:** 40–49.
- **Wave:** 2 (step 05). **Depends on:** area A (plans 10–19) and area B (plans 20–29).
- **Starts from:** mobile queue and history screens; `apps/mobile/src/lib/playback/lastPlaybackStorage.ts`; `apps/mobile/src/playback/PlaybackProvider.tsx` (where sign-in clears the snapshot); `apps/mobile/src/playback/crossDevice/`; `apps/mobile/src/screens/library/PlaylistDetailScreen.tsx` (the `queue_history_sync` check); `apps/mobile/src/screens/home/useHomeRowPlayback.ts`.
- **Owns:** those files. The mobile banner is a new component, not `MembershipExpiredBanner`. `PlaylistDetailScreen` is yours, including the add-to-playlist control on that screen staying membership (R48's control on this file only).
- **Does not edit:** `FullPlayerScreen.tsx` (area H). Leave its `queue_history_sync` check in place and say so for R27. Do not edit `useFeatureGate.ts` (area G), `useAddToPlaylist.tsx` (area G), Add by RSS repositories (area F), or string catalogs.
- **R85:** playing an existing row is allowed. Now-playing and playback replay allow an existing row only. An insert is refused. `update-is-active` stays available. Follow that. Do not invent a third behavior.

### Area E — Web subscribe, follows, Add by RSS, and gates that stay

- **Rows:** R11, R13, R17, R44, R49, R51, R53, R56, R63, R65, R83 (and R1, R2, R3).
- **Plan number block:** 50–59.
- **Wave:** 2 (step 06). **Depends on:** area A (plans 10–19) and area B (plans 20–29).
- **Starts from:** `apps/web/src/hooks/useMembershipGate.ts`; `apps/web/src/utils/membership/modalForMembership403.tsx`; `apps/web/src/components/Media/Header/SubscribeButton.tsx`; `apps/web/src/utils/addByRSS/backgroundRefresh.ts`; web follow, playlist, clip, notification, API key, and OPML pages.
- **Owns:** those web files. R65 names which dialog and which action. It does not choose the English (R67, area J).
- **Does not edit:** web queue and history pages (area I), `accessTier.ts`, API routes, mobile files, string catalogs.

### Area F — Mobile Add by RSS on the device

- **Rows:** R40, R41, R42, R43, R45, R62, R73, R74, R75 (and R1, R2, R3).
- **Plan number block:** 60–69.
- **Wave:** 2 (step 07). **Depends on:** area A (plans 10–19).
- **Starts from:** mobile Add by RSS repositories and `apps/mobile/src/lib/addByRss/` (device parse and credentials); `apps/mobile/src/auth/completeMobilePasswordLogin.ts` (Add by RSS login settle only); `addByRssSignedInRefresh`.
- **Owns:** those files. This is the device data migration (`account_id_text` scope). `add_by_rss_add` stays membership for the server path (R81); the phone path does not call it for a free account.
- **Does not edit:** the subscription-offer UI or the Add by RSS sign-in picker (area H, R15). You may edit the Add by RSS settle in `completeMobilePasswordLogin.ts`. Area H adds both pickers later and must not rewrite your settle. R42 stays for feeds the person does not select, and for every signed-out feed when the account is lapsed: they stay hidden while signed in.
- **R73, R74, R75 are decided.** Keep the password in SecureStore, keyed to the account. Device-only feeds stay on the phone after renewal. A membership-era feed keeps the phone copy until a server refresh is newer, then the server copy replaces it. Do not block.

### Area G — Mobile gates that stay membership

- **Rows:** R48, R50, R52, R54, R57, R66 (and R1, R2, R3).
- **Plan number block:** 70–79.
- **Wave:** 2 (step 08). **Depends on:** area A (plans 10–19) and area B (plans 20–29).
- **Starts from:** `apps/mobile/src/membership/useFeatureGate.ts`; `apps/mobile/src/screens/library/useAddToPlaylist.tsx`; `LibraryPlaylistsScreen`; clip create/edit/delete; notification settings; auto-download; downloads and offline playback.
- **Owns:** those files, including the mobile dialog that R66 describes (which dialog and which action, not the English). `LibraryPlaylistsScreen` and `useAddToPlaylist.tsx` are yours. The add control on `PlaylistDetailScreen` is area D's file; do not edit that screen.
- **Does not edit:** `PlaylistDetailScreen.tsx`, `FullPlayerScreen.tsx`, Add by RSS repositories, `completeMobilePasswordLogin.ts`, string catalogs.

### Area H — Mobile subscribe, follows, and the sign-in offer

- **Rows:** R10, R12, R14, R15, R16, R18 (and R1, R2, R3).
- **Plan number block:** 80–89.
- **Wave:** 3 (step 09). **Depends on:** area A (plans 10–19), area D (plans 40–49), area F (plans 60–69), and area G (plans 70–79).
- **Starts from:** `PodcastDetailScreen`, `AlbumDetailScreen`, `ArtistDetailScreen`, and `FullPlayerScreen` (`subscribe_sync`); person, playlist, and account follow call sites; `apps/mobile/src/data/repositories/subscriptionsSignupMerge.ts`; `apps/mobile/src/auth/completeMobilePasswordLogin.ts`.
- **Owns:** the subscribe and follow call sites, and both sign-in pickers (R15). `FullPlayerScreen` is yours for `subscribe_sync` only. Leave the `queue_history_sync` check in place (R27). In `completeMobilePasswordLogin.ts`, add the pickers without rewriting area F's Add by RSS settle.
- **Does not edit:** `useFeatureGate.ts`, `PlaylistDetailScreen.tsx` (area D), Add by RSS repositories, string catalogs.
- **R15 is decided.** Plan the subscription picker and the separate Add by RSS picker as round 3 describes them. The caps come from the server. Do not block.

### Area I — Web queue and history

- **Rows:** R31, R37, R38 (and R1, R2, R3).
- **Plan number block:** 90–99.
- **Wave:** 3 (step 10). **Depends on:** area B (plans 20–29), area D (plans 40–49), and area E (plans 50–59).
- **Starts from:** web queue and history pages and `apps/web/src/hooks/useQueueAddWithGate.ts`.
- **Owns:** those web queue and history files. The banner is on the website (R31), same behavior as area D's mobile banner. Read that plan. Read area E's modal plan before editing `modalForMembership403.tsx`. Prefer a queue-page component. Edit the modal only for the renew-on-add path, and list the file.
- **Does not edit:** `SubscribeButton.tsx`, Add by RSS web utils, mobile files, string catalogs.
- **R31 is decided.** Plan the web banner with the read-only and renew-on-add plans. Do not block. Do not write the banner sentence (R67).

### Area J — Gate and banner sentences

- **Rows:** R64, R67 (and R1, R2, R3).
- **Plan number block:** 100–109.
- **Wave:** 4 (step 11). **Depends on:** areas C, D, E, F, G, H, and I (plans 30–99).
- **Starts from:** the membership strings already used by the web modal and `useFeatureGate`, and the i18n catalogs those call sites use.
- **Owns:** the string catalogs only. R64 is already decided: record "Log in to use this feature" with no membership wording for #786. Do not build boosting.
- **Open (R67):** propose the sentences for the queue and history banner, the lapsed gate, and the never-member gate, each with the dialog or banner it goes on. Then BLOCK so the operator can approve them. Do not pick a default. Record the decided labels from R86 ("Expired membership", "Active membership", "More info") in the catalogs. Do not invent different headers. Other new sentences this set needs (the sign-in pickers, for example) go in the plans as decisions, not as a substitute for R67.

### Area K — Rules, docs, and skills

- **Rows:** R6, R7, R70, R71, R72 (and R1, R2, R3).
- **Plan number block:** 110–119.
- **Wave:** 4 (step 12). **Depends on:** areas A, C, D, E, F, G, H, and I (plans 10–19 and 30–99).
- **Starts from:** `docs/proposals/mobile/_master-plan_/phase-2/details/700-access-tiers-and-membership-gating.md`; `.cursor/rules/mobile-anonymous-vs-account-features.mdc`; `.cursor/rules/mobile-account-scoped-data.mdc`; `.cursor/rules/no-membership-expiry-notifications.mdc`; the `membership-expiry-ux-contract` and `entitlement-gating-rollout` skills.
- **Owns:** those docs, rules, and skills. Describe the behavior. Do not paste sentences that R67 has not approved. R72 follows area F's plans, including the resumed answer for R73.
- **Does not edit:** product code or string catalogs.

## Waves

| Wave | Step | Area | Planning model |
| --- | --- | --- | --- |
| 1 | 02 | A — shared tier table | Cursor Grok 4.7 · extra high |
| 1 | 03 | B — API membership checks and OPML | Cursor Grok 4.7 · extra high |
| 1 | 04 | C — weekly lapse reminder and the lapsed comparison | Cursor Grok 4.7 · high |
| 2 | 05 | D — mobile queue, history, and playback | Cursor Grok 4.7 · high |
| 2 | 06 | E — web gates, subscribe, and Add by RSS | Cursor Grok 4.7 · high |
| 2 | 07 | F — mobile Add by RSS on the device | Cursor Grok 4.7 · extra high |
| 2 | 08 | G — mobile gates that stay membership | Cursor Grok 4.7 · high |
| 3 | 09 | H — mobile subscribe, follows, and the sign-in offer | Cursor Grok 4.7 · high |
| 3 | 10 | I — web queue and history | Cursor Grok 4.7 · high |
| 4 | 11 | J — gate and banner sentences | Cursor Grok 4.7 · high |
| 4 | 12 | K — rules, docs, and skills | Cursor Grok 4.7 · high |

## Order

First planning pass. Wave 1 has no plan dependency. Wave 2 reads areas A and B. Wave 3 reads the wave 2 plans it shares files with. Wave 4 reads the behavior plans and writes sentences and guidance.

First review, 2026-12-15. The operator kept every choice under Decisions to review. Two confirmations are in `00-REQUEST.md`: the queue and history banner, including when both lists are empty, and a lapsed OPML import phone-parses every failed URL while a Trial import leaves that feed failed. Plan 62 also updates the Related bullet in `add-by-rss-client-held-credentials.mdc`. No new ledger rows.

Assemble, 2026-12-15. Each ledger Plan matches that plan's `## Rows`. R1, R2, and R3 are on every numbered plan. `COPY-PASTA.md` and `00-EXECUTION-ORDER.md` group prompts into six phases whose files are disjoint, then a close prompt that runs alone.

## Shared files at implementation time

- `packages/helpers/src/lib/accessTier.ts` and `accountTrust.ts` — area A only.
- `apps/api` membership checks and `packages/mq` OPML import — area B only.
- `accountMembership.ts`, the expiry banner/toast, and the lapsed comparison screen — area C only.
- `PlaylistDetailScreen.tsx`, last-playback storage, `PlaybackProvider.tsx` — area D only.
- Web modal, subscribe, follow, and web Add by RSS — area E. Area I may edit the modal only for renew-on-add, after area E.
- Mobile Add by RSS storage and the Add by RSS settle in `completeMobilePasswordLogin.ts` — area F, then area H adds both sign-in pickers in that file.
- `useFeatureGate.ts`, `useAddToPlaylist.tsx`, `LibraryPlaylistsScreen` — area G only.
- `FullPlayerScreen.tsx` — area H, subscribe check only; the queue check stays.
- Web queue pages — area I only.
- String catalogs — area J only.
- The 700 doc, the three rules, and the two skills — area K only.
- `release-notes/scratchpad/<type>-<slug>.md` — Assemble applies the shared-scratchpad rule.

## Open questions

None. The first review kept every planner choice, including the R67 sentences in plan 100.

## Decisions to review

First planning pass. Each item is a choice the request did not settle. The operator kept every item on 2026-12-15. Steps 02, 08, 10, and 12 listed none.

### Step 03 — API membership checks and OPML

- **Plan 21.** A session with a valid membership can still insert through now-playing and replay. The 403 is the existing membership-expired body, and it applies when the membership is missing. The alternative is that those routes never insert for anyone, including a current member.
- **Plan 20.** A follow does not create notification rows unless the membership is valid and notifications are allowed. The follow still succeeds. The alternative is to create those rows whenever auto-enable on subscribe is on.
- **Plan 22.** An OPML feed that is in Podcast Index and not in the catalog uses the directory-add capability, the same gate as on-demand add. The alternative is to treat that feed as a free directory follow.
- **Plan 22.** A mixed OPML is accepted, and each refused feed is `failed`. The alternative is to reject the whole import when any feed needs a membership the account lacks.

### Step 04 — weekly lapse reminder and the lapsed comparison

- **Plan 30.** One stored dismissal per browser hides the website toast and the website banner together. The other option was a separate clock for each.
- **Plan 30.** The week starts at the dismiss instant and does not reset when `expiresAt` changes. The other option was a new week for each expiry.
- **Plan 31.** Anyone who is not expired, including someone signed out, is sent from `/membership/lapsed` to `/membership` and does not see the table. The other option was a page of its own with new copy.
- **Plan 31.** The table is fourteen check rows: five that still work after expiry, then nine that return with an active Trial or Premium. Cells are a check or empty. Directory Add by RSS is left off because an active Trial does not get it. The other option was to reuse the public marketing rows. Row labels, in order: Subscribe to Podcasts; Follow People, Playlists, and Profiles; Download Episodes; See, Play, and Remove Queue and History; Add by RSS on the Phone; Add to Queue and History; Mark Episodes as Played; Listening Across Devices; Add and Refresh Feeds on the Website; Create and Edit Playlists; Create and Edit Clips; Notifications; Auto-Download; Developer API Keys. The first five are available after expiry. The last nine are available only with an active Trial or Premium.
- **Plan 31.** The page title is the already chosen "Expired membership". The other option was a new title sentence.

### Step 05 — mobile queue, history, and playback

- **Plan 40.** The snapshot is cleared only when the account can sync the queue. The other option was to keep clearing it on every sign-in.
- **Plan 40.** A free account with an empty player is not filled from the server queue. The other option was to adopt the queue head whenever the player is empty.
- **Plan 42.** The banner is text only, with no button and no "More info", for every signed-in account that is denied `queue_history_sync`. The other option was a Renew button, or showing it only after expiry.
- **Plan 42.** History swipe label key is `features.history.remove_from_history`, English "Remove from History". The other option was to reuse "Remove from Queue".
- **Plan 42.** Queue reorder opens the membership dialog and does not send the add. The other option was to send the add and show the dialog after the 403.
- **Plan 43.** Follow on this screen uses `follow_playlist`. Edit and reorder use valid membership. The other option was to leave follow on `queue_history_sync`.

### Step 06 — web gates, subscribe, and Add by RSS

- **Plan 50.** A lapsed Trial and a lapsed Premium get one dialog: title `membership.gate.title_expired`, body `membership.membership_expired`, button `membership.extend_my_membership`, href `/membership/renew`. The other option was Buy for a lapsed Trial and Extend for a lapsed Premium.
- **Plans 50 and 57.** A never-member account gets title `membership.premium_required`, body `membership.feature_premium_only_explanation`, button `membership.cta_upgrade_text`, href `/membership`, including Create API Key. Directory Add by RSS keeps its Trial mailto body. The other option was the API-key-only title.
- **Plan 50.** Those two button keys stay the shared purchase strings. The other option was new keys whose English says Renew and Upgrade before that copy is approved.
- **Plan 53.** A free account's Add by RSS background refresh syncs the list and does not first-parse. The other option was keeping today's first parse.
- **Plan 53.** Save and check on an existing feed's credentials page still saves on this browser, then the parse can open the dialog. The other option was blocking that button before any save.

### Step 07 — mobile Add by RSS on the device

- **Plan 60.** One row per feed URL. The primary key stays `feed_url`. A second row per account would split downloads, seen state, live status, and auto-download.
- **Plans 60 and 61.** An explicit add while a free account is signed in takes a signed-out row as that account's phone-only feed. The other option was to leave the signed-out row and refuse the add. Feeds they do not add stay signed-out and hidden while signed in.
- **Plans 60 and 61.** Another account's owned row is never overwritten, parsed, or shown. The add stops with the form still filled and no new catalog sentence.
- **Plans 60 and 63.** "Newer" is parse-cache `updatedAt` strictly greater than `device_bundle_written_at`. `device_checked_at` also moves on a failed check, so it is the wrong clock. A null phone time still adopts, which keeps today's server overwrite for existing rows.
- **Plan 64.** A lapsed OPML import phone-parses every `failed` URL, including an indexed directory-add the server refused. Both refusals are `failed`, so they cannot be split. The phone copy is Add by RSS and is not uploaded. `blocked` and `rate_limited` stay refused.
- **Plan 63.** Signup still moves credentials. The later picker copies them and leaves the signed-out pair. That matches today's signup settle and today's sign-in copy. `'move'` versus `'copy'` is an argument on `saveSignedOutAddByRssFeedsToAccount`.
- **Plan 62.** Switching the API host still deletes phone-only passwords. Keeping them would leave secrets in SecureStore after the index is wiped.

### Step 09 — mobile subscribe, follows, and the sign-in offer

- **Plan 85.** Unselected directory subscriptions are not kept as a hidden phone-only set. After the offer finishes, the account walk replaces the local directory cache. The alternative was to hide them while signed in, the way unselected Add by RSS feeds stay hidden.
- **Plan 81.** The phone does not gain an account-follow button. Following an account stays on the web. The alternative was a follow control on `ProfileScreen`.
- **Plan 85.** Unlimited hides the counter and starts with every row selected. The alternative was a sentence that there is no cap.
- **Plan 85.** If the person count or the directory walk fails, the subscription screen shows retry and does not upload. The alternative was to treat the failure as zero follows already on the account.
- **Plan 85.** Picker chrome uses these keys and English. Area J adds the catalog entries. The alternative was to wait on the still-open membership sentences. English: Add Subscriptions; Add by RSS; Clear; Select; "You can select {{count}} more."; Add; "Could not load this list."

### Step 11 — gate and banner sentences

Step 11 listed `## Decisions` as none, and wrote these into plan 100 as approved. The request still asks the operator to approve them (R67). Confirm or replace:

- Queue and history banner, `features.queue.membership_banner`, phone and website: "You can play and remove what is already here. Adding resumes when you renew your Premium membership."
- Never-member body, `membership.feature_premium_only_explanation`: "This feature needs a membership." The directory-add sentence stays the mail sentence.
- Lapsed body stays "Your membership has expired." Titles and buttons stay "Membership Expired", "Extend Membership", "Premium Required", and "Upgrade to Premium".
