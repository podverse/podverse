# Free account tier — copy-pasta prompts

Issue: https://github.com/podverse/podverse/issues/787

## How to use

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one heading have disjoint files. The runner runs them one at a time in this checkout.
Fast stays off.

Select the **Cursor model** and **Reasoning** in the Cursor UI before pasting a prompt. The lines
above each fence are that selection. They are not part of the paste.

**Run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run 787-free-account-tier`

That starts plan-runner. It stops at the first blocker. Prompts run one at a time in this checkout.

Every product prompt shares a phase with another prompt, so none of them writes
`release-notes/scratchpad/feature-free-account-tier.md`. Each puts its plan's entry in its final
message under `Release notes entry`. The last prompt runs alone and appends them.

## Models

| Prompt | Model | Reasoning | Why |
| --- | --- | --- | --- |
| 10 | Cursor Grok 4.7 | high | Shared gate table every other prompt builds on |
| 11 | Cursor Grok 4.7 | medium | Lock the caps that already match the request |
| 20 | Cursor Grok 4.7 | high | Follow routes stop enforcing membership |
| 21 | Cursor Grok 4.7 | high | Now-playing and replay allow an existing row only |
| 22 | Cursor Grok 4.7 | high | OPML follows and Add by RSS match the tiers |
| 23 | Cursor Grok 4.7 | extra high | Playlist create, update, and add stay membership |
| 24 | Cursor Grok 4.7 | extra high | Clip create and update stay membership |
| 28 | Cursor Grok 4.7 | extra high | API key create stays membership |
| 29 | Cursor Grok 4.7 | extra high | Listen and open stats stay as they are |
| 30 | Cursor Grok 4.7 | high | Expired notice returns seven days after dismiss |
| 60 | Cursor Grok 4.7 | high | Device migration for the feed owner column |
| 84 | Cursor Grok 4.7 | high | Account payload includes the follow cap |
| 100 | Cursor Grok 4.7 | high | Approved banner, gate, and sign-in sentences |
| 25 | Cursor Grok 4.7 | extra high | Device registration stays membership |
| 31 | Cursor Grok 4.7 | high | Lapsed comparison screen and More info |
| 40 | Cursor Grok 4.7 | extra high | Sign-in keeps the on-device resume |
| 43 | Cursor Grok 4.7 | medium | Playlist follow uses the account key |
| 50 | Cursor Grok 4.7 | extra high | Lapsed and never-member dialogs |
| 51 | Cursor Grok 4.7 | high | Web subscribe and follow for a free account |
| 52 | Cursor Grok 4.7 | medium | Seen state stays an account write |
| 58 | Cursor Grok 4.7 | medium | OPML import is not pre-gated |
| 61 | Cursor Grok 4.7 | extra high | Phone parse for a free account |
| 75 | Cursor Grok 4.7 | medium | Downloads and offline playback stay open |
| 80 | Cursor Grok 4.7 | high | Subscribe on the phone without a membership |
| 81 | Cursor Grok 4.7 | high | Person follow without a membership |
| 92 | Cursor Grok 4.7 | extra high | Website playback must not insert a queue row |
| 26 | Cursor Grok 4.7 | extra high | Auto-download registration stays membership |
| 27 | Cursor Grok 4.7 | extra high | Server Add by RSS parse stays membership |
| 41 | Cursor Grok 4.7 | extra high | Playback must not insert a queue row |
| 54 | Cursor Grok 4.7 | high | Playlist create and edit stay membership |
| 55 | Cursor Grok 4.7 | medium | Clip create and edit stay membership |
| 56 | Cursor Grok 4.7 | high | Notification enable stays membership |
| 57 | Cursor Grok 4.7 | medium | API key create uses the shared dialog |
| 62 | Cursor Grok 4.7 | extra high | Phone-only passwords stay keyed to the account |
| 63 | Cursor Grok 4.7 | extra high | Renewal does not upload phone-only feeds |
| 64 | Cursor Grok 4.7 | high | Lapsed OPML stores failed feeds on the phone |
| 70 | Cursor Grok 4.7 | extra high | Mobile dialog matches the two web actions |
| 82 | Cursor Grok 4.7 | medium | Seen sync stays an account write |
| 112 | Cursor Grok 4.7 | medium | Weekly dismissal in the rule and the skill |
| 114 | Cursor Grok 4.7 | medium | Account-tier features skip the membership guard |
| 42 | Cursor Grok 4.7 | high | Queue and history banner, play, and remove |
| 53 | Cursor Grok 4.7 | high | Website Add by RSS stays readable |
| 71 | Cursor Grok 4.7 | high | Playlist create and add stop on tap |
| 72 | Cursor Grok 4.7 | high | Clip edit and save stop on tap |
| 73 | Cursor Grok 4.7 | medium | Notification writes stay membership |
| 74 | Cursor Grok 4.7 | high | Auto-download toggles stay membership |
| 85 | Cursor Grok 4.7 | extra high | Both sign-in pickers |
| 113 | Cursor Grok 4.7 | medium | Phone-only feeds in the account-data rule |
| 83 | Cursor Grok 4.7 | medium | Player queue icon opens when signed in |
| 90 | Cursor Grok 4.7 | high | Website banner, play, and history remove |
| 91 | Cursor Grok 4.7 | high | Add and reorder open the renew dialog |
| 110 | Cursor Grok 4.7 | medium | 700 detail matches subscribe and the banner |
| 111 | Cursor Grok 4.7 | medium | Feature rule matches subscribe and the banner |
| Close | Cursor Grok 4.7 | low | Scratchpad, archive, and verification |

## Phase 1 — Shared table, API gates, dismissal, device schema, and catalog

10, 11, 20, 21, 22, 23, 24, 28, 29, 30, 60, 84, 100 run one at a time. They run after none.

- 10 owns `packages/helpers/src/lib/accessTier.ts`, `packages/helpers/src/lib/accessTier.test.ts`.
- 11 owns `packages/helpers/src/lib/accountTrust.ts`, `packages/helpers/src/lib/accountTrust.test.ts`.
- 20 owns `apps/api/src/controllers/account/accountFollowingChannel.ts`, `apps/api/src/controllers/account/accountFollowingPerson.ts`, `apps/api/src/controllers/account/accountFollowingPlaylist.ts`, `apps/api/src/controllers/account/accountFollowingAccount.ts`, `apps/api/src/lib/tasteSubscribeSeed.ts`, `apps/api/src/test/account-follows-notifications.test.ts`.
- 21 owns `apps/api/src/lib/auth/index.ts`, `apps/api/src/controllers/queue/queuePlaybackMembership.ts`, `apps/api/src/controllers/queue/queueResource.ts`, `apps/api/src/controllers/queue/queueResourceClip.ts`, `apps/api/src/controllers/queue/queueResourceItem.ts`, `apps/api/src/controllers/queue/queueResourceItemAddByRSS.ts`, `apps/api/src/controllers/queue/queueResourceItemSoundbite.ts`, `packages/orm/src/services/queue/queueResource.ts`, `apps/api/src/test/queue.test.ts`, `packages/orm/src/services/queue/queueResource.playbackCreate.test.ts`.
- 22 owns `packages/mq/src/functions/mq/rss/processOpmlImport.ts`, `packages/mq/src/functions/mq/rss/processOpmlImport.test.ts`, `apps/api/src/controllers/account/accountOpmlImport.ts`, `apps/workers/src/commands/mq/rss/runOpmlImport.integration.test.ts`.
- 23 owns `apps/api/src/test/playlist.test.ts`.
- 24 owns `apps/api/src/test/clip.test.ts`.
- 28 owns `apps/api/src/test/account-api-keys.integration.test.ts`.
- 29 owns `apps/api/src/test/stats.track.test.ts`.
- 30 owns `packages/helpers/src/lib/accountMembership.ts`, `packages/helpers/src/lib/accountMembership.test.ts`, `packages/helpers/src/index.ts`, `apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`, `apps/web/src/components/Toast/MembershipExpirationToast.tsx`, `apps/web/src/components/Banner/MembershipExpiredBanner.tsx`, `apps/web/src/utils/membership/membershipExpiryDismissal.ts`, `apps/web/src/utils/localSettings/localSettings.ts`, `apps/web/src/contexts/LocalSettings.tsx`, `apps/web/e2e/membership-expiry-dismissal.spec.ts`, `apps/mobile/e2e/membership-expiry-dismissal.yaml`.
- 60 owns `apps/mobile/src/data/db/schema.ts`, `apps/mobile/src/data/db/migrations.ts`, `apps/mobile/src/data/db/migrations.test.ts`, `apps/mobile/src/prefs/addByRSSFeeds.ts`, `apps/mobile/src/data/repositories/addByRssDevicePath.ts`, `apps/mobile/src/data/repositories/addByRssDevicePath.test.ts`, `apps/mobile/src/data/repositories/addByRssRepository.ts`, `apps/mobile/src/data/repositories/addByRssLoginSettle.ts`, `apps/mobile/src/hooks/useAddByRssFeeds.ts`, `.cursor/rules/add-by-rss-data-contracts.mdc`.
- 84 owns `packages/helpers/src/dtos/account/accountMembershipStatus.ts`, `packages/helpers/src/lib/follow/followLimitTier.ts`, `packages/helpers/src/lib/follow/followLimitTier.test.ts`, `apps/api/openapi.yml`.
- 100 owns `packages/i18n-catalog/consumer/originals/en-US.json`, `packages/i18n-catalog/consumer/originals/es.json`, `packages/i18n-catalog/consumer/originals/fr.json`, `packages/i18n-catalog/consumer/originals/el-GR.json`, `packages/i18n-catalog/consumer/overrides/en-US.json`, `packages/i18n-catalog/consumer/overrides/es.json`, `packages/i18n-catalog/consumer/overrides/fr.json`, `packages/i18n-catalog/consumer/overrides/el-GR.json`.

- [x] **10 — Access tier table**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/10-access-tier-table.md

Prompts 11, 20, 21, 22, 23, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **11 — Account trust caps**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/11-account-trust-caps.md

Prompts 10, 20, 21, 22, 23, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **20 — Follow without a membership**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/20-follow-without-membership.md

Prompts 10, 11, 21, 22, 23, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **21 — Queue playback of an existing row**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/21-queue-add-remove-promote.md

Prompts 10, 11, 20, 22, 23, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **22 — OPML import tiers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/22-opml-import-tiers.md

Prompts 10, 11, 20, 21, 23, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **23 — Playlist gates stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/23-playlist-gates-stay.md

Prompts 10, 11, 20, 21, 22, 24, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **24 — Clip gates stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/24-clip-gates-stay.md

Prompts 10, 11, 20, 21, 22, 23, 28, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **28 — API key create stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/28-api-key-create-stays.md

Prompts 10, 11, 20, 21, 22, 23, 24, 29, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **29 — Stats listen and open stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/29-stats-listen-open-stay.md

Prompts 10, 11, 20, 21, 22, 23, 24, 28, 30, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **30 — Weekly expiry dismissal**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/30-weekly-expiry-dismissal.md

Prompts 10, 11, 20, 21, 22, 23, 24, 28, 29, 60, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **60 — Add by RSS owner column**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/60-add-by-rss-owner-column.md

Prompts 10, 11, 20, 21, 22, 23, 24, 28, 29, 30, 84, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **84 — Follow cap on the account**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/84-follow-cap-on-account.md

Prompts 10, 11, 20, 21, 22, 23, 24, 28, 29, 30, 60, 100 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **100 — Catalog strings**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/100-decided-catalog-strings.md

Prompts 10, 11, 20, 21, 22, 23, 24, 28, 29, 30, 60, 84 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
After the catalog edits, run npm run i18n:compile and npm run i18n:validate from the repo root. Those two commands are part of this plan.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run the test suite, lint, or formatters on broad globs. Do not run test or report commands. The two i18n commands above are allowed.
```

## Phase 2 — Clients that follow those gates

25, 31, 40, 43, 50, 51, 52, 58, 61, 75, 80, 81, 92 run one at a time. They run after 10, 20, 21, 22, 30, 60, 100.

- 25 owns `apps/api/src/test/account-follows-notifications.test.ts`, `apps/api/src/test/account-devices.test.ts`.
- 31 owns `packages/helpers/src/lib/lapsedMembershipComparison.ts`, `packages/helpers/src/lib/lapsedMembershipComparison.test.ts`, `packages/helpers/src/index.ts`, `packages/helpers/src/lib/appRoutes.ts`, `apps/web/src/app/membership/lapsed/page.tsx`, `apps/web/src/lib/seo/routeSeoPolicy.ts`, `apps/web/src/lib/seo/routeSeoPolicy.test.ts`, `apps/web/src/app/robots.ts`, `apps/web/src/components/Banner/MembershipExpiredBanner.tsx`, `apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`, `apps/mobile/src/components/membership/LapsedComparisonTable.tsx`, `apps/mobile/src/screens/more/LapsedComparisonScreen.tsx`, `apps/mobile/src/navigation/index.tsx`, `apps/web/e2e/membership-lapsed-comparison.spec.ts`, `apps/web/e2e/membership-expiry-dismissal.spec.ts`, `apps/mobile/e2e/membership-lapsed-comparison.yaml`.
- 40 owns `apps/mobile/src/lib/playback/lastPlaybackSignIn.ts`, `apps/mobile/src/lib/playback/lastPlaybackSignIn.test.ts`, `apps/mobile/src/lib/playback/lastPlaybackStorage.ts`, `apps/mobile/src/playback/PlaybackProvider.tsx`.
- 43 owns `apps/mobile/src/screens/library/playlistDetailAccess.ts`, `apps/mobile/src/screens/library/playlistDetailAccess.test.ts`, `apps/mobile/src/screens/library/PlaylistDetailScreen.tsx`.
- 50 owns `apps/web/src/utils/membership/modalForMembership403.tsx`, `apps/web/src/utils/membership/modalForMembership403.test.ts`, `apps/web/src/hooks/useMembershipGate.ts`, `apps/web/e2e/membership-gating.spec.ts`, `apps/web/e2e/podcast-index-feed-add-trial-blocked.spec.ts`, `apps/web/e2e/settings-developer.spec.ts`.
- 51 owns `apps/web/e2e/subscribe-lapsed.spec.ts`.
- 52 owns `apps/web/e2e/channel-seen-lapsed.spec.ts`.
- 58 owns `apps/web/e2e/settings-opml-lapsed.spec.ts`.
- 61 owns `apps/mobile/src/lib/addByRss/parsePath.ts`, `apps/mobile/src/lib/addByRss/parsePath.test.ts`, `apps/mobile/src/lib/addByRss/credentials.ts`, `apps/mobile/src/lib/addByRss/credentials.test.ts`, `apps/mobile/src/data/repositories/addByRssRepository.ts`, `apps/mobile/src/data/repositories/addByRssPromotion.ts`, `apps/mobile/src/hooks/useAddByRssFeeds.ts`, `apps/mobile/src/hooks/useAddByRssAddFlow.ts`, `apps/mobile/src/screens/rss/useAddByRssCredentialsForm.ts`, `apps/mobile/src/screens/home/addByRss/useAddByRssFeedCheck.ts`, `apps/mobile/src/screens/home/AddByRssHomeDetailScreen.tsx`, `apps/mobile/src/sync/syncJobs.ts`, `apps/mobile/src/sync/addByRssSignedInRefresh.ts`, `.cursor/rules/mobile-react-native.mdc`, `.cursor/rules/add-by-rss-client-held-credentials.mdc`.
- 75 owns no files.
- 80 owns `apps/mobile/src/screens/podcast/subscribeSyncAccess.ts`, `apps/mobile/src/screens/podcast/subscribeSyncAccess.test.ts`, `apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx`, `apps/mobile/src/screens/album/AlbumDetailScreen.tsx`, `apps/mobile/src/screens/artist/ArtistDetailScreen.tsx`, `apps/mobile/src/screens/player/FullPlayerScreen.tsx`.
- 81 owns `apps/mobile/src/screens/person/personFollowAccess.ts`, `apps/mobile/src/screens/person/personFollowAccess.test.ts`, `apps/mobile/src/screens/person/PersonDetailScreen.tsx`.
- 92 owns `apps/web/src/lib/queue/queuePlaybackWrite.ts`, `apps/web/src/lib/queue/queuePlaybackWrite.test.ts`, `apps/web/src/hooks/useQueueResourceUpdateNowPlaying.tsx`, `apps/web/src/hooks/__tests__/useQueueResourceUpdateNowPlaying.test.tsx`, `apps/web/src/hooks/useQueueResourceMoveNowPlayingToHistory.tsx`, `apps/web/src/hooks/__tests__/useQueueResourceMoveNowPlayingToHistory.test.tsx`, `apps/web/src/hooks/useAddByRSSPositionSave.tsx`, `apps/web/src/hooks/__tests__/useAddByRSSPositionSave.test.tsx`, `apps/web/src/hooks/usePlayAddByRSS.tsx`, `apps/web/src/hooks/__tests__/usePlayAddByRSS.test.tsx`, `apps/web/src/lib/queue/optimisticQueueLeave.ts`, `apps/web/src/hooks/useOptimisticQueueLeave.ts`, `apps/web/src/hooks/useMediaPlayerControllerQueueHeadLoading.ts`, `apps/web/e2e/queue-playback-lapsed.spec.ts`.

- [x] **25 — Notification registration stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/25-notification-registration-stays.md

Prompts 31, 40, 43, 50, 51, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 20 already edited `apps/api/src/test/account-follows-notifications.test.ts`. Keep those edits and add this plan's.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **31 — Lapsed comparison**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/31-lapsed-comparison.md

Prompts 25, 40, 43, 50, 51, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 30 already edited `packages/helpers/src/index.ts`. Keep those edits and add this plan's. Plan 30 already edited `apps/web/src/components/Banner/MembershipExpiredBanner.tsx`. Keep those edits and add this plan's. Plan 30 already edited `apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`. Keep those edits and add this plan's. Plan 30 already edited `apps/web/e2e/membership-expiry-dismissal.spec.ts`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **40 — Last playback at sign-in**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/40-last-playback-sign-in.md

Prompts 25, 31, 43, 50, 51, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **43 — Playlist detail gates**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/43-playlist-detail-gates.md

Prompts 25, 31, 40, 50, 51, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **50 — Web membership dialog**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/50-web-membership-gate-dialog.md

Prompts 25, 31, 40, 43, 51, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **51 — Web subscribe and follow**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/51-web-subscribe-and-follow.md

Prompts 25, 31, 40, 43, 50, 52, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **52 — Web seen state**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/52-web-seen-state.md

Prompts 25, 31, 40, 43, 50, 51, 58, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **58 — Web OPML import**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/58-web-opml-import.md

Prompts 25, 31, 40, 43, 50, 51, 52, 61, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **61 — Free account phone parse**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/61-free-account-phone-parse.md

Prompts 25, 31, 40, 43, 50, 51, 52, 58, 75, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 60 already edited `apps/mobile/src/data/repositories/addByRssRepository.ts`. Keep those edits and add this plan's. Plan 60 already edited `apps/mobile/src/hooks/useAddByRssFeeds.ts`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **75 — Downloads and offline stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/75-downloads-offline-stay.md

Prompts 25, 31, 40, 43, 50, 51, 52, 58, 61, 80, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
This plan edits no files. Confirm downloads and offline playback stay open. Do not add a gate.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **80 — Subscribe without a membership**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/80-subscribe-without-membership.md

Prompts 25, 31, 40, 43, 50, 51, 52, 58, 61, 75, 81, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **81 — Follow a person**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/81-follow-person.md

Prompts 25, 31, 40, 43, 50, 51, 52, 58, 61, 75, 80, 92 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **92 — Web playback of an existing row**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/92-web-playback-existing-row.md

Prompts 25, 31, 40, 43, 50, 51, 52, 58, 61, 75, 80, 81 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 3 — Phone parse follow-through, mobile dialog, and web actions

26, 27, 41, 54, 55, 56, 57, 62, 63, 64, 70, 82, 112, 114 run one at a time. They run after 10, 20, 21, 23, 24, 25, 28, 30, 31, 40, 50, 61.

- 26 owns `apps/api/src/test/account-devices.test.ts`.
- 27 owns `apps/api/src/test/account-follows-notifications.test.ts`, `apps/api/src/test/external-services-and-meta.test.ts`.
- 41 owns `apps/mobile/src/data/repositories/playbackOutbox.ts`, `apps/mobile/src/data/repositories/playbackOutbox.test.ts`, `apps/mobile/src/data/repositories/playbackOutboxRepository.ts`, `apps/mobile/src/playback/PlaybackProvider.tsx`.
- 54 owns `apps/web/src/app/playlist/create/PlaylistCreatePageForm.tsx`, `apps/web/src/app/playlist/edit/[playlist_id]/PlaylistEditPageForm.tsx`, `apps/web/src/components/Modal/ModalPlaylistAddTo.tsx`, `apps/web/e2e/playlist-create-lapsed.spec.ts`.
- 55 owns `apps/web/src/components/Modal/ModalClip.tsx`, `apps/web/src/components/Clip/ClipForm.tsx`, `apps/web/src/app/clip/edit/[clip_id]/ClipEditPageForm.tsx`, `apps/web/e2e/clip-create-lapsed.spec.ts`.
- 56 owns `apps/web/src/components/Media/Header/NotificationIconButton.tsx`, `apps/web/src/components/Settings/Panels/SettingsNotifications/SettingsNotifications.tsx`, `apps/web/src/components/Settings/Panels/SettingsNotifications/usePushChannelControls.ts`, `apps/web/src/components/Person/PersonNotificationSettings.tsx`, `apps/web/src/components/List/ListChannelSettings.tsx`, `apps/web/src/components/Auth/SignInPushPrompt.tsx`, `apps/web/e2e/notification-bell-lapsed.spec.ts`.
- 57 owns `apps/web/src/components/Settings/Panels/SettingsDeveloper/SettingsDeveloper.tsx`, `apps/web/src/components/Settings/Panels/SettingsDeveloper/ModalCreateApiKey.tsx`, `apps/web/e2e/settings-developer.spec.ts`.
- 62 owns `apps/mobile/src/lib/addByRss/credentials.ts`, `apps/mobile/src/lib/addByRss/credentials.test.ts`, `apps/mobile/src/data/repositories/addByRssCredentialStore.ts`, `apps/mobile/src/data/clearLocalLibraryForApiSwitch.ts`, `apps/mobile/src/auth/AuthProvider.tsx`, `.cursor/rules/add-by-rss-client-held-credentials.mdc`.
- 63 owns `apps/mobile/src/lib/addByRss/domain.ts`, `apps/mobile/src/lib/addByRss/domain.test.ts`, `apps/mobile/src/data/repositories/addByRssDevicePath.ts`, `apps/mobile/src/data/repositories/addByRssDevicePath.test.ts`, `apps/mobile/src/data/repositories/addByRssRepository.ts`, `apps/mobile/src/data/repositories/addByRssLoginSettle.ts`.
- 64 owns `apps/mobile/src/lib/addByRss/opmlDeviceFeeds.ts`, `apps/mobile/src/lib/addByRss/opmlDeviceFeeds.test.ts`, `apps/mobile/src/hooks/useOpmlImport.ts`.
- 70 owns `apps/mobile/src/membership/membershipGateCopy.ts`, `apps/mobile/src/membership/membershipGateCopy.test.ts`, `apps/mobile/src/membership/MembershipGateProvider.tsx`, `apps/mobile/src/components/feedback/GatedFeatureNotice.tsx`, `apps/mobile/App.tsx`, `apps/mobile/src/navigation/index.tsx`, `apps/mobile/src/screens/search/PodcastIndexFeedPreviewScreen.tsx`, `apps/mobile/e2e/membership-gate.yaml`.
- 82 owns `apps/mobile/src/sync/syncJobs.ts`.
- 112 owns `.cursor/rules/no-membership-expiry-notifications.mdc`, `.agents/skills/membership-expiry-ux-contract/SKILL.md`.
- 114 owns `.agents/skills/entitlement-gating-rollout/SKILL.md`.

- [x] **26 — Auto-download stays on the API**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/26-auto-download-stays.md

Prompts 27, 41, 54, 55, 56, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 25 already edited `apps/api/src/test/account-devices.test.ts`. Keep those edits and add this plan's.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **27 — Server Add by RSS stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/27-add-by-rss-server-stays.md

Prompts 26, 41, 54, 55, 56, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 25 already edited `apps/api/src/test/account-follows-notifications.test.ts`. Keep those edits and add this plan's.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **41 — Playback of an existing row**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/41-playback-existing-row.md

Prompts 26, 27, 54, 55, 56, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 40 already edited `apps/mobile/src/playback/PlaybackProvider.tsx`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **54 — Web playlist gates**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/54-web-playlist-gates.md

Prompts 26, 27, 41, 55, 56, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **55 — Web clip gates**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/55-web-clip-gates.md

Prompts 26, 27, 41, 54, 56, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **56 — Web notification gates**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/56-web-notification-gates.md

Prompts 26, 27, 41, 54, 55, 57, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **57 — Web API key gate**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/57-web-api-key-gate.md

Prompts 26, 27, 41, 54, 55, 56, 62, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 50 already edited `apps/web/e2e/settings-developer.spec.ts`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **62 — Device feed credentials**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/62-device-feed-credentials.md

Prompts 26, 27, 41, 54, 55, 56, 57, 63, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 61 already edited `apps/mobile/src/lib/addByRss/credentials.ts`. Keep those edits and add this plan's. Plan 61 already edited `apps/mobile/src/lib/addByRss/credentials.test.ts`. Keep those edits and add this plan's. Plan 61 already edited `.cursor/rules/add-by-rss-client-held-credentials.mdc`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **63 — Renewal and login settle**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/63-renewal-and-login-settle.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 64, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 60 already edited `apps/mobile/src/data/repositories/addByRssDevicePath.ts`. Keep those edits and add this plan's. Plan 60 already edited `apps/mobile/src/data/repositories/addByRssDevicePath.test.ts`. Keep those edits and add this plan's. Plan 61 already edited `apps/mobile/src/data/repositories/addByRssRepository.ts`. Keep those edits and add this plan's. Plan 60 already edited `apps/mobile/src/data/repositories/addByRssLoginSettle.ts`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **64 — OPML on the phone**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/64-opml-device-add-by-rss.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 63, 70, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **70 — Mobile gate dialog**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/70-mobile-gate-dialog.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 63, 64, 82, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 31 already edited `apps/mobile/src/navigation/index.tsx`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **82 — Seen state stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/82-seen-state-stays.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 63, 64, 70, 112, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 61 already edited `apps/mobile/src/sync/syncJobs.ts`. Keep those edits and add this plan's.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **112 — Weekly expiry guidance**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/112-weekly-expiry-guidance.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 63, 64, 70, 82, 114 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **114 — Entitlement gate order**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/114-entitlement-gate-order.md

Prompts 26, 27, 41, 54, 55, 56, 57, 62, 63, 64, 70, 82, 112 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 4 — Queue screens, sign-in offer, and the writes that stay membership

42, 53, 71, 72, 73, 74, 85, 113 run one at a time. They run after 10, 27, 31, 41, 50, 60, 62, 63, 70, 84.

- 42 owns `apps/mobile/src/lib/queue/queueHistoryMembershipBanner.ts`, `apps/mobile/src/lib/queue/queueHistoryMembershipBanner.test.ts`, `apps/mobile/src/components/feedback/QueueHistoryMembershipBanner.tsx`, `apps/mobile/src/screens/library/LibraryQueueScreen.tsx`, `apps/mobile/src/screens/library/LibraryHistoryScreen.tsx`.
- 53 owns `apps/web/src/utils/addByRSS/backgroundRefresh.ts`, `apps/web/src/utils/addByRSS/backgroundRefresh.test.ts`, `apps/web/src/hooks/useAddByRSSAddFeedFlow.ts`, `apps/web/src/components/AddByRSS/List/AddByRSSListClient.tsx`, `apps/web/src/components/AddByRSS/List/AddByRSSLivestreamsPageClient.tsx`, `apps/web/src/components/AddByRSS/List/AddByRSSIndexedItemsPageClient.tsx`, `apps/web/src/components/AddByRSS/List/AddByRSSArtistsPageClient.tsx`, `apps/web/src/app/add-by-rss/podcast/AddByRSSPodcastPageDetailClient.tsx`, `apps/web/src/app/add-by-rss/album/AddByRSSAlbumPageClient.tsx`, `apps/web/e2e/add-by-rss-lapsed.spec.ts`.
- 71 owns `apps/mobile/src/screens/library/playlistWriteAccess.ts`, `apps/mobile/src/screens/library/playlistWriteAccess.test.ts`, `apps/mobile/src/screens/library/useAddToPlaylist.tsx`, `apps/mobile/src/screens/library/LibraryPlaylistsScreen.tsx`, `apps/mobile/src/screens/library/PlaylistFormScreen.tsx`.
- 72 owns `apps/mobile/src/screens/clip/clipAuthoringAccess.ts`, `apps/mobile/src/screens/clip/clipAuthoringAccess.test.ts`, `apps/mobile/src/screens/clip/ClipDetailScreen.tsx`, `apps/mobile/src/screens/clip/MakeClipScreen.tsx`, `apps/mobile/src/screens/library/LibraryMyClipsScreen.tsx`.
- 73 owns `apps/mobile/src/lib/notifications/notificationWriteAccess.ts`, `apps/mobile/src/lib/notifications/notificationWriteAccess.test.ts`, `apps/mobile/src/hooks/useChannelNotifications.ts`, `apps/mobile/src/hooks/usePersonNotifications.ts`.
- 74 owns `apps/mobile/src/downloads/autoDownloadPressAccess.ts`, `apps/mobile/src/downloads/autoDownloadPressAccess.test.ts`, `apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx`, `apps/mobile/src/screens/more/MoreSettingsDownloadsScreen.tsx`, `apps/mobile/src/components/channel/ChannelSettingsPane.tsx`.
- 85 owns `apps/mobile/src/auth/signInOfferSelection.ts`, `apps/mobile/src/auth/signInOfferSelection.test.ts`, `apps/mobile/src/auth/signInOfferHold.ts`, `apps/mobile/src/auth/SignInLibraryOfferHost.tsx`, `apps/mobile/src/auth/completeMobilePasswordLogin.ts`, `apps/mobile/src/screens/auth/SignInCapPicker.tsx`, `apps/mobile/src/screens/auth/SignInSubscriptionOfferScreen.tsx`, `apps/mobile/src/screens/auth/SignInAddByRssOfferScreen.tsx`, `apps/mobile/src/components/primitives/CheckboxMark.tsx`, `apps/mobile/src/data/repositories/subscriptionsRepository.ts`, `apps/mobile/src/data/repositories/subscriptionsSignupMerge.ts`, `apps/mobile/src/data/db/schema.ts`, `apps/mobile/src/navigation/index.tsx`, `apps/mobile/App.tsx`, `apps/mobile/src/notifications/SignInPushPromptHost.tsx`.
- 113 owns `.cursor/rules/mobile-account-scoped-data.mdc`.

- [x] **42 — Queue and history screens**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/42-queue-history-screens.md

Prompts 53, 71, 72, 73, 74, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **53 — Web Add by RSS read-only**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/53-web-add-by-rss-readonly.md

Prompts 42, 71, 72, 73, 74, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **71 — Playlist create and add stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/71-playlist-create-add-stay.md

Prompts 42, 53, 72, 73, 74, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **72 — Clip authoring stays**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/72-clip-authoring-stay.md

Prompts 42, 53, 71, 73, 74, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **73 — Notification gates stay**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/73-notification-gates-stay.md

Prompts 42, 53, 71, 72, 74, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **74 — Auto-download stays on the phone**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/74-auto-download-stay.md

Prompts 42, 53, 71, 72, 73, 85, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **85 — Sign-in offers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/787-free-account-tier/85-sign-in-offers.md

Prompts 42, 53, 71, 72, 73, 74, 113 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 60 already edited `apps/mobile/src/data/db/schema.ts`. Keep those edits and add this plan's. Plan 70 already edited `apps/mobile/src/navigation/index.tsx`. Keep those edits and add this plan's. Plan 70 already edited `apps/mobile/App.tsx`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **113 — Account-scoped phone feeds**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/113-account-scoped-phone-feeds.md

Prompts 42, 53, 71, 72, 73, 74, 85 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 5 — Website queue banner and the player queue icon

83, 90 run one at a time. They run after 21, 42, 50.

- 83 owns `apps/mobile/src/components/player/FullPlayerActionRow.tsx`.
- 90 owns `apps/web/src/lib/queue/queueHistoryMembershipBanner.ts`, `apps/web/src/lib/queue/queueHistoryMembershipBanner.test.ts`, `apps/web/src/components/Queue/QueueHistoryMembershipBanner.tsx`, `apps/web/src/components/Queue/QueueHistoryMembershipBanner.module.scss`, `apps/web/src/app/queues/QueuesPageListHeader.tsx`, `apps/web/src/app/history/HistoryPageListHeader.tsx`, `apps/web/src/components/List/Queues/ListQueueResources.tsx`, `apps/web/src/app/history/HistoryPageList.tsx`, `apps/web/src/components/List/Queues/ListHistoryResources.tsx`, `apps/web/src/components/List/Queues/ListQueueResourceRow.tsx`, `apps/web/src/components/List/Podcasts/Episodes/ListEpisodeRow.tsx`, `apps/web/src/components/List/Music/Albums/Tracks/ListTrackRow.tsx`, `apps/web/src/components/List/Clips/ListClipRow.tsx`, `apps/web/src/components/List/ItemSoundbites/ListItemSoundbiteRow.tsx`, `apps/web/e2e/queue-history-lapsed.spec.ts`.

- [x] **83 — Player queue icon**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/83-player-queue-icon.md

Prompts 90 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **90 — Web queue and history banner**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/90-web-queue-history-banner.md

Prompts 83 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 6 — Website queue add, the access-tier doc, and the feature rule

91, 110, 111 run one at a time. They run after 10, 30, 31, 42, 50, 51, 61, 62, 80, 83, 85, 90.

- 91 owns `apps/web/src/hooks/useQueueAddWithGate.ts`, `apps/web/src/hooks/useQueueAddWithGate.test.tsx`, `apps/web/src/components/List/Queues/ListQueueResourceRow.tsx`, `apps/web/src/components/List/Podcasts/Episodes/ListEpisodeRow.tsx`, `apps/web/src/components/List/Music/Albums/Tracks/ListTrackRow.tsx`, `apps/web/src/components/List/Clips/ListClipRow.tsx`, `apps/web/src/components/List/ItemSoundbites/ListItemSoundbiteRow.tsx`, `apps/web/src/components/List/Playlists/ListPlaylistResourceRow.tsx`, `apps/web/src/components/Common/Podcast/Episode/CommonEpisodeRow.tsx`, `apps/web/src/components/Common/Artist/Album/Track/CommonTrackListRow.tsx`, `apps/web/src/components/Core/Podcast/Episodes/CoreEpisodeHeaderPlaySection.tsx`, `apps/web/src/components/Core/Artist/Album/Track/CoreTrackHeaderPlaySection.tsx`, `apps/web/src/components/Media/Clip/ClipHeaderPlaySection.tsx`, `apps/web/src/components/Media/ItemSoundbite/ItemSoundbiteHeaderPlaySection.tsx`, `apps/web/src/components/AddByRSS/Podcast/Episode/AddByRSSEpisodeRow.tsx`, `apps/web/src/components/AddByRSS/Podcast/Episode/AddByRSSEpisodeDetailHeader.tsx`, `apps/web/src/components/AddByRSS/Artist/Album/Track/AddByRSSTrackRow.tsx`, `apps/web/src/components/AddByRSS/Artist/Album/Track/AddByRSSTrackDetailHeader.tsx`, `apps/web/e2e/queue-add-lapsed.spec.ts`.
- 110 owns `docs/proposals/mobile/_master-plan_/phase-2/details/700-access-tiers-and-membership-gating.md`.
- 111 owns `.cursor/rules/mobile-anonymous-vs-account-features.mdc`.

- [x] **91 — Web queue add renews**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/787-free-account-tier/91-web-queue-add-renew.md

Prompts 110, 111 are in this heading and run one at a time in this checkout. Edit only this plan's Files.
Plan 90 already edited `apps/web/src/components/List/Queues/ListQueueResourceRow.tsx`. Keep those edits and add this plan's. Plan 90 already edited `apps/web/src/components/List/Podcasts/Episodes/ListEpisodeRow.tsx`. Keep those edits and add this plan's. Plan 90 already edited `apps/web/src/components/List/Music/Albums/Tracks/ListTrackRow.tsx`. Keep those edits and add this plan's. Plan 90 already edited `apps/web/src/components/List/Clips/ListClipRow.tsx`. Keep those edits and add this plan's. Plan 90 already edited `apps/web/src/components/List/ItemSoundbites/ListItemSoundbiteRow.tsx`. Keep those edits and add this plan's.

Do not edit release-notes/scratchpad/feature-free-account-tier.md. Copy this plan's release scratchpad section into your final message under the heading Release notes entry.

Issue 787 is recorded on the plan. Search open issues again before the first product edit. Do not run any gh write. Do not open another issue when 787 covers this plan.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **110 — Access tiers doc**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/110-access-tiers-doc.md

Prompts 91, 111 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

- [x] **111 — Feature rule**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/787-free-account-tier/111-feature-rule.md

Prompts 91, 110 are in this heading and run one at a time in this checkout. Edit only this plan's Files.

This plan's release scratchpad is none. Do not edit release-notes/scratchpad/feature-free-account-tier.md.

Issue 787 is recorded on the plan. This plan does not change product behavior on its own. Do not run any gh write. Do not open another issue.

Do not edit COPY-PASTA.md. Do not move this plan to completed/. The last prompt archives the set.

Do not run tests, lint, or formatters on broad globs. Do not run test or report commands.
```

## Phase 7 — Archive

Close runs alone, after 91, 110, 111. It runs the lint, type-check, build, and unit gate,
appends the scratchpad entries, moves the set, and carries the cumulative verification.

- [x] **Close — Archive the set**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** low

```
Read and execute .llm/plans/active/787-free-account-tier/00-EXECUTION-ORDER.md

You are the last prompt. That file is the phase order. The review answers in 00-REQUEST.md are settled.

From the repo root, run these and fix until they pass. This prompt may run them. Do not run API integration, web E2E, or mobile Maestro.

npm run lint:build:fix
npm run lint
npm run type-check
npm run build
npm run test:unit

Then append release notes. Do not change product source, tests, or guidance except to fix a failure in those five commands. The scratchpad file is release-notes/scratchpad/feature-free-account-tier.md. Create it if it is missing. Do not edit release-notes/scratchpad/README.md or another branch's file.

Every earlier prompt shared a phase, so none wrote that file. Read their final messages in .artifacts/plan-runner/787-free-account-tier/. Append each Release notes entry that is real text, in the prompt order below. Skip an entry that is none. Skip a heading that is already in the file. When a final message has no entry, append that plan's release scratchpad section.

Prompt order for entries:
- Shared gate table lets a free account subscribe (plan 10)
- A signed-in account can follow without a membership (plan 20)
- Playing a saved queue row stays available after membership ends (plan 21)
- OPML import follows subscribe and Add by RSS (plan 22)
- Expired membership reminder returns after a week (plan 30)
- Add by RSS rows can remember an account (plan 60)
- The account payload includes the follow cap (plan 84)
- Decided membership and sign-in strings (plan 100)
- Lapsed membership comparison (plan 31)
- A free account keeps the on-device resume at sign-in (plan 40)
- Playlist follow works without a membership (plan 43)
- Membership dialog on a tapped action (plan 50)
- Free account Add by RSS stays on the phone (plan 61)
- A free account can subscribe on the phone (plan 80)
- Following a person works without a membership (plan 81)
- Playing on the website does not add a queue row after membership ends (plan 92)
- Playing on a free account does not add a queue row (plan 41)
- API key create uses the shared membership dialog (plan 57)
- Phone-only Add by RSS passwords stay on the phone (plan 62)
- Renewed membership does not upload phone-only feeds (plan 63)
- OPML on a free account stores the other feeds on the phone (plan 64)
- Membership tap dialog matches the two actions (plan 70)
- Queue and history stay open after membership ends (plan 42)
- Website Add by RSS stays readable after membership ends (plan 53)
- Playlist create and add still ask for a membership (plan 71)
- Clip edit still asks for a membership (plan 72)
- Notification switches keep the membership check (plan 73)
- Album and artist auto-download asks for a membership first (plan 74)
- Signing in can add this phone's subscriptions (plan 85)
- The player queue icon opens for a free account (plan 83)
- Queue and history stay open on the website after membership ends (plan 90)
- Adding to the queue asks for a membership (plan 91)

Do not edit an entry that is already there. Do not commit or push. Do not run gh. Do not post a comment and do not close issue 787.

After the scratchpad is updated and the five commands pass, move the whole set:

mv .llm/plans/active/787-free-account-tier .llm/plans/completed/

Do not tick checkboxes. The runner ticks them after you finish.

End your response with the cumulative verification for the whole set. Assume no earlier prompt's API, web E2E, or Maestro run was the operator's check. Two fenced bash blocks, and the blocks must parse in fish. Do not use a heredoc, a VAR=value prefix, or double brackets. Do not put a leave-running Metro or API server in either block. Omit lint, type-check, build, and unit tests. You already ran those.

Above the first block, say it is the Root tab. The commands are:

npm run test:e2e:api
make e2e_test_web_report_spec SPEC=e2e/add-by-rss-lapsed.spec.ts,e2e/channel-seen-lapsed.spec.ts,e2e/clip-create-lapsed.spec.ts,e2e/membership-expiry-dismissal.spec.ts,e2e/membership-gating.spec.ts,e2e/membership-lapsed-comparison.spec.ts,e2e/notification-bell-lapsed.spec.ts,e2e/playlist-create-lapsed.spec.ts,e2e/podcast-index-feed-add-trial-blocked.spec.ts,e2e/queue-add-lapsed.spec.ts,e2e/queue-history-lapsed.spec.ts,e2e/queue-playback-lapsed.spec.ts,e2e/settings-developer.spec.ts,e2e/settings-opml-lapsed.spec.ts,e2e/subscribe-lapsed.spec.ts
open .artifacts/e2e-reports/latest/index.html

Above the second block, say it is the Mobile Maestro tab. Say these flows are API-backed, so Mobile E2E Metro, Mobile E2E API, Mobile E2E iOS, and Mobile E2E Android must already be up, and Mobile Metro must be stopped first. Point at apps/mobile/e2e/HOW-TO-RUN.md. The commands are:

npm run mobile:e2e:test -- membership-expiry-dismissal,membership-lapsed-comparison,membership-gate
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html
```
