# Pre-beta code tidy — execution order

Phases run one after another. Prompts under one phase run at the same time. Their files are disjoint.

Every prompt is Cursor Grok 4.7. Opus 5.5 and Codex 5.3 are unused. Reasoning is copied from the plan.

Run the set from the repo root, **Root** tab:

```bash
./scripts/abcplan/run.sh run pre-beta-code-tidy
```

That command passes `--parallel`. It runs every pending prompt under the first pending heading, then waits for that heading to finish.

## Rows left as they are

These rows have no implementation plan. The area step read the code and left it.

- R1, R2, R3 — HTTP, error, and rate-limit helpers
- R10, R11, R12 — DTO mappers
- R25, R26, R27 — external service clients and small packages
- R31, R32, R33 — auth, billing, playback, and sync
- R53, R54, R55 — documentation, owned by `pre-beta-docs-essential`

## Open questions

None. The first review kept plan 100.

## Phase 1 — Independent extractions

No plan in this phase lists another plan under ## Runs after. File lists are disjoint, including root `package.json` and `package-lock.json` (plan 100 only) and `release-notes/scratchpad.md` (nobody; every scratchpad is none).

27 prompts, at the same time. Each owns only the files below.

### 20 — Validation summary

- Plan: `20-validation-summary.md`
- Rows: R4, R5, R6
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/api/src/lib/startup/validation.ts`
  - `apps/management-api/src/lib/startup/validation.ts`
  - `apps/workers/src/lib/startup/validation.ts`
  - `apps/web/scripts/validate-env.ts`
  - `apps/management-web/scripts/validate-env.ts`

### 30 — Notification link message types

- Plan: `30-notification-link-message-types.md`
- Rows: R7, R8, R9
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `packages/helpers/src/lib/appRoutes.ts`
  - `packages/helpers/src/lib/notificationDestination.ts`
  - `packages/helpers/src/lib/accountNotificationLine.ts`

### 31 — Description link href

- Plan: `31-description-link-href.md`
- Rows: R7, R8, R9
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers/src/lib/descriptionMarkdown.ts`
  - `packages/helpers/src/lib/descriptionDocument.ts`

### 33 — Plain object guard

- Plan: `33-plain-object-guard.md`
- Rows: R7, R8, R9
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers/src/lib/accountPlaybackStream.ts`
  - `packages/helpers/src/lib/accountEventStream.ts`

### 50 — Configured theme selection

- Plan: `50-configured-theme-selection.md`
- Rows: R13, R14, R15
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `packages/ui/src/lib/uiTheme/configuredTheme.ts`
  - `packages/ui/src/lib/uiTheme/configuredTheme.test.ts`
  - `packages/ui/src/index.ts`
  - `apps/management-web/src/utils/uiTheme.ts`
  - `apps/web/src/utils/localSettings/uiTheme.ts`
  - `apps/management-web/src/components/ManagementThemeSwitcher/ManagementThemeSwitcher.tsx`
  - `apps/web/src/components/Settings/Panels/SettingsGeneral/SettingsThemeSelector.tsx`

### 60 — Add by RSS indexed items page

- Plan: `60-add-by-rss-indexed-items-page.md`
- Rows: R16, R17, R18
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/AddByRSS/List/indexedItemsPage.ts`
  - `apps/web/src/components/AddByRSS/List/indexedItemsPage.test.ts`
  - `apps/web/src/components/AddByRSS/List/AddByRSSIndexedItemsPageClient.tsx`
  - `apps/web/src/app/add-by-rss/page.tsx`
  - `apps/web/src/components/AddByRSS/List/AddByRSSEpisodesPageClient.tsx`
  - `apps/web/src/components/AddByRSS/List/AddByRSSTracksPageClient.tsx`

### 61 — Add by RSS guid normalize

- Plan: `61-add-by-rss-guid-normalize.md`
- Rows: R16, R17, R18
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `packages/helpers/src/lib/addByRSS/guid.ts`
  - `packages/helpers/src/lib/addByRSS/guid.test.ts`
  - `packages/helpers/src/index.ts`
  - `apps/web/src/utils/addByRSS/listedFeeds.ts`
  - `apps/web/src/utils/addByRSS/listedFeeds.test.ts`
  - `apps/web/src/utils/addByRSS/remoteItemRefs.ts`
  - `apps/web/src/utils/addByRSS/publisherLinks.ts`
  - `apps/web/src/utils/addByRSS/artistPageAddByRss.ts`
  - `apps/web/src/utils/addByRSS/actions.ts`
  - `apps/mobile/src/lib/addByRss/publisherRefs.ts`

### 70 — TypeORM query result readers

- Plan: `70-typeorm-query-result-readers.md`
- Rows: R19, R20, R21
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/orm/src/lib/queryResultRows.ts`
  - `packages/orm/src/lib/queryResultRows.test.ts`
  - `packages/orm/src/services/account/accountApiKey.ts`
  - `packages/orm/src/services/account/accountSession.ts`
  - `packages/orm/src/services/account/accountSecondFactorStore.ts`
  - `packages/orm/src/services/accountContentLog.ts`
  - `packages/orm/src/services/archivedFollowConversion.ts`
  - `packages/orm/src/services/archiver.ts`
  - `packages/orm/src/services/stats/statsPopularityRefresh.ts`
  - `packages/orm/src/services/stats/statsDailyDevSeed.ts`

### 71 — Playlist list query helpers

- Plan: `71-playlist-list-query-helpers.md`
- Rows: R19, R20, R21
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/orm/src/services/playlist/playlistListQueryHelpers.ts`
  - `packages/orm/src/services/playlist/playlistListQueryHelpers.test.ts`
  - `packages/orm/src/services/playlist/playlist.ts`
  - `packages/orm/src/services/playlist/playlistTag.ts`
  - `packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts`

### 80 — Shared channel and item tag mappers

- Plan: `80-share-channel-item-tag-mappers.md`
- Rows: R22, R23, R24
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/parser-mapping/src/compat/partytime/sharedTagMappers.ts`
  - `packages/parser-mapping/src/compat/partytime/sharedTagMappers.test.ts`
  - `packages/parser-mapping/src/compat/partytime/channel.ts`
  - `packages/parser-mapping/src/compat/partytime/item.ts`

### 100 — Runtime config sidecar shell

- Plan: `100-runtime-config-sidecar-shell.md`
- Rows: R28, R29, R30
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/runtime-config-sidecar/package.json`
  - `packages/runtime-config-sidecar/tsconfig.json`
  - `packages/runtime-config-sidecar/src/index.ts`
  - `packages/runtime-config-sidecar/src/runtimeConfigSidecar.ts`
  - `packages/runtime-config-sidecar/src/runtimeConfigSidecar.test.ts`
  - `apps/web/sidecar/package.json`
  - `apps/web/sidecar/src/server.ts`
  - `apps/management-web/sidecar/package.json`
  - `apps/management-web/sidecar/src/server.ts`
  - `package.json`
  - `package-lock.json`

### 120 — Catalog likes batch

- Plan: `120-catalog-likes-batch.md`
- Rows: R34, R35, R36
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/hooks/useCatalogLikesBatch.ts`
  - `apps/web/src/hooks/useLikesItemBatch.ts`
  - `apps/web/src/hooks/useLikesClipBatch.ts`
  - `apps/web/src/hooks/__tests__/useCatalogLikesBatch.test.tsx`

### 121 — Subscribed directory sort options

- Plan: `121-subscribed-directory-sort-options.md`
- Rows: R34, R35, R36
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/utils/dropdownMenuItems.ts`
  - `apps/web/src/utils/dropdownMenuItems.test.ts`
  - `apps/web/src/app/_media-lists/podcasts/PodcastsPageDropdownConfig.ts`
  - `apps/web/src/app/_media-lists/artists/ArtistsPageDropdownConfig.ts`
  - `apps/web/src/app/_media-lists/albums/AlbumsPageDropdownConfig.ts`
  - `apps/web/src/app/profiles/ProfilesPageDropdownConfig.ts`

### 122 — AV category list search params

- Plan: `122-av-category-list-search-params.md`
- Rows: R34, R35, R36
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/app/_media-lists/avCategoryListSearchParams.ts`
  - `apps/web/src/app/_media-lists/avCategoryListSearchParams.test.ts`
  - `apps/web/src/app/_media-lists/episodes/episodesListSsr.ts`
  - `apps/web/src/app/_media-lists/clips/clipsListSsr.ts`

### 123 — Music channel list search params

- Plan: `123-music-channel-list-search-params.md`
- Rows: R34, R35, R36
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/app/_media-lists/musicChannelListSearchParams.ts`
  - `apps/web/src/app/_media-lists/musicChannelListSearchParams.test.ts`
  - `apps/web/src/app/_media-lists/artists/artistsListSsr.ts`
  - `apps/web/src/app/_media-lists/albums/albumsListSsr.ts`

### 130 — Parse id param

- Plan: `130-parse-id-param.md`
- Rows: R37, R38, R39
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/management-api/src/lib/params.ts`
  - `apps/management-api/src/lib/params.test.ts`
  - `apps/management-api/src/routes/users.ts`
  - `apps/management-api/src/routes/feeds.ts`
  - `apps/management-api/src/routes/feedRemoteStubs.ts`
  - `apps/management-api/src/routes/feedMergeReview.ts`
  - `apps/management-api/src/routes/database.ts`
  - `apps/management-api/src/routes/stats.ts`
  - `apps/management-api/src/routes/admins.ts`

### 140 — Podcast settings feed status lines

- Plan: `140-podcast-settings-feed-status-lines.md`
- Rows: R40, R41, R42
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: medium
- Files:
  - `apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx`

### 150 — Plain object row guard

- Plan: `150-plain-object-row-guard.md`
- Rows: R43, R44, R45
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLoopLib.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/rehearsalPhaseHandlers.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.test.ts`
  - `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts`

### 160 — Subscribed item nodes

- Plan: `160-subscribed-item-nodes.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Subscribed/SubscribedItemNodes.tsx`
  - `apps/web/src/components/Subscribed/SubscribedItemNodes.test.tsx`
  - `apps/web/src/components/Subscribed/SubscribedEpisodeNodes.tsx`
  - `apps/web/src/components/Subscribed/SubscribedTrackNodes.tsx`

### 161 — Core subscribed item page

- Plan: `161-core-subscribed-item-page.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Core/CoreSubscribedItemPage.tsx`
  - `apps/web/src/components/Core/CoreSubscribedItemPage.test.tsx`
  - `apps/web/src/components/Core/Podcast/Episodes/CoreEpisodes.tsx`
  - `apps/web/src/components/Core/Artist/Album/Track/CoreTracks.tsx`

### 162 — Common item list nodes

- Plan: `162-common-item-list-nodes.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Common/Item/CommonItemListNodes.tsx`
  - `apps/web/src/components/Common/Item/CommonItemListNodes.test.tsx`
  - `apps/web/src/components/Common/Podcast/Episode/CommonEpisodeNodes.tsx`
  - `apps/web/src/components/Common/Artist/Album/Track/CommonTrackNodes.tsx`

### 163 — Common channel list nodes

- Plan: `163-common-channel-list-nodes.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Common/CommonChannelListNodes.tsx`
  - `apps/web/src/components/Common/CommonChannelListNodes.test.tsx`
  - `apps/web/src/components/Common/Podcast/CommonPodcastNodes.tsx`
  - `apps/web/src/components/Common/Artist/CommonArtistNodes.tsx`
  - `apps/web/src/components/Common/Artist/Album/CommonAlbumNodes.tsx`

### 164 — Core channel list item

- Plan: `164-core-channel-list-item.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Core/coreChannelListItem.ts`
  - `apps/web/src/components/Core/coreChannelListItem.test.tsx`
  - `apps/web/src/components/Core/Podcast/CorePodcastRow.tsx`
  - `apps/web/src/components/Core/Podcast/CorePodcastGridNode.tsx`
  - `apps/web/src/components/Core/Artist/CoreArtistRow.tsx`
  - `apps/web/src/components/Core/Artist/CoreArtistGridNode.tsx`
  - `apps/web/src/components/Core/Artist/Album/CoreAlbumRow.tsx`
  - `apps/web/src/components/Core/Artist/Album/CoreAlbumGridNode.tsx`

### 165 — Core channel page list

- Plan: `165-core-channel-page-list.md`
- Rows: R46, R47, R48
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/web/src/components/Core/CoreChannelPageList.tsx`
  - `apps/web/src/components/Core/CoreChannelPageList.test.tsx`
  - `apps/web/src/components/Core/Artist/CoreArtists.tsx`
  - `apps/web/src/components/Core/Artist/Album/CoreAlbums.tsx`
  - `apps/web/src/components/Core/Podcast/CorePodcasts.tsx`

### 170 — API key expiration choice label

- Plan: `170-api-key-expiration-choice-label.md`
- Rows: R49, R50, R51
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/mobile/src/screens/more/accountApiKeyRows.ts`
  - `apps/mobile/src/screens/more/accountApiKeyRows.test.ts`
  - `apps/mobile/src/screens/more/MoreSettingsDeveloperCreateScreen.tsx`
  - `apps/mobile/src/screens/more/MoreSettingsDeveloperExpirationScreen.tsx`

### 171 — Stats range menu label keys

- Plan: `171-stats-range-menu-label-keys.md`
- Rows: R49, R50, R51
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/mobile/src/screens/browse/browseTypes.test.ts`
  - `apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx`
  - `apps/mobile/src/screens/album/AlbumDetailScreen.tsx`
  - `apps/mobile/src/screens/library/LibraryPlaylistsScreen.tsx`

### 173 — Mobile non-empty trimmed string

- Plan: `173-mobile-non-empty-trimmed-string.md`
- Rows: R49, R50, R51
- Runs after: none
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/mobile/src/lib/rows/homeRowMappers.test.ts`
  - `apps/mobile/src/lib/rows/homeRowMappers.ts`
  - `apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.test.ts`
  - `apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.ts`
  - `apps/mobile/src/screens/home/homeFeedData.test.ts`
  - `apps/mobile/src/screens/home/homeFeedData.ts`

## Phase 2 — After the first extractions

Each prompt waits on one Phase 1 plan and edits none of that plan's files. The seven file lists are disjoint from each other.

7 prompts, at the same time. Each owns only the files below.

### 21 — Startup validation display

- Plan: `21-startup-validation-display.md`
- Rows: R4, R5, R6
- Runs after: 20
- Model: Cursor Grok 4.7 · Reasoning: medium
- Files:
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/management-api/src/lib/startup/validation.ts`

### 32 — Non-empty trimmed string

- Plan: `32-non-empty-trimmed-string.md`
- Rows: R7, R8, R9
- Runs after: 30
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `packages/helpers/src/lib/primitives.ts`
  - `packages/helpers/src/lib/guards.test.ts`
  - `packages/helpers/src/lib/notificationDestination.ts`
  - `packages/helpers/src/lib/accountNotificationLine.ts`
  - `packages/helpers/src/lib/podcastIndexFeedReference.ts`
  - `packages/helpers/src/lib/person/localCredits.ts`
  - `packages/helpers/src/lib/item/itemEnclosure.ts`
  - `packages/helpers/src/lib/image-candidates/chapterArtwork.ts`

### 51 — Global error translation hook

- Plan: `51-global-error-translation-hook.md`
- Rows: R13, R14, R15
- Runs after: 50
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `packages/ui/src/hooks/useGlobalErrorTranslations.ts`
  - `packages/ui/src/hooks/useGlobalErrorTranslations.test.tsx`
  - `packages/ui/src/index.ts`
  - `apps/web/src/app/global-error.tsx`
  - `apps/management-web/src/app/global-error.tsx`

### 81 — Shared remote item field mapper

- Plan: `81-share-remote-item-field-mapper.md`
- Rows: R22, R23, R24
- Runs after: 80
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/parser-mapping/src/compat/partytime/remoteItemField.ts`
  - `packages/parser-mapping/src/compat/partytime/channel.remoteItemField.test.ts`
  - `packages/parser-mapping/src/compat/partytime/channel.ts`

### 151 — Worker non-empty trimmed string

- Plan: `151-non-empty-trimmed-string.md`
- Rows: R43, R44, R45
- Runs after: 150
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts`
  - `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`
  - `apps/workers/src/commands/orm/v4Library/replayLegacyRowsLib.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibraryLib.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalogLib.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedStageCatalog.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedStageCatalogLib.ts`
  - `apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts`
  - `apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts`
  - `apps/workers/src/commands/dev/devSeedLocalUserContent.ts`

### 172 — Add by RSS artist album guid

- Plan: `172-add-by-rss-artist-album-guid.md`
- Rows: R49, R50, R51
- Runs after: 61
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.test.ts`
  - `apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.ts`

### 180 — ORM query rows export

- Plan: `180-orm-query-rows-export.md`
- Rows: R52
- Runs after: 70
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/orm/src/index.ts`
  - `apps/management-api/src/orm/services/adminSession.ts`
  - `apps/management-api/src/lib/auth/adminSecondFactorStore.ts`

## Phase 3 — Second follow-ups

Plan 22 waits on 21. Plan 152 waits on 151. Plan 181 waits on 180 (and on 70, which finished in Phase 1). The three file lists are disjoint.

3 prompts, at the same time. Each owns only the files below.

### 22 — User agent format

- Plan: `22-user-agent-format.md`
- Rows: R4, R5, R6
- Runs after: 21
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/api/src/lib/startup/validation.ts`
  - `apps/management-api/src/lib/startup/validation.ts`
  - `apps/workers/src/lib/startup/validation.ts`

### 152 — Worker command option

- Plan: `152-worker-command-option.md`
- Rows: R43, R44, R45
- Runs after: 151
- Model: Cursor Grok 4.7 · Reasoning: high
- Files:
  - `apps/workers/src/commands/commandLineOption.ts`
  - `apps/workers/src/commands/commandLineOption.test.ts`
  - `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`
  - `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsal.ts`
  - `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts`
  - `apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts`
  - `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts`
  - `apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts`
  - `apps/workers/src/commands/orm/v4Catalog/writeLegacyPodcastMap.ts`

### 181 — ORM statement row count export

- Plan: `181-orm-statement-row-count-export.md`
- Rows: R52
- Runs after: 70, 180
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/orm/src/index.ts`
  - `apps/management-api/src/orm/services/adminSession.ts`

## Phase 4 — Bucket storage env

Plan 23 waits on 22. It is alone because it edits the same startup files as 22.

### 23 — Bucket storage env

- Plan: `23-bucket-storage-env.md`
- Rows: R4, R5, R6
- Runs after: 22
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/management-api/src/lib/startup/validation.ts`
  - `apps/workers/src/lib/startup/validation.ts`

## Phase 5 — JWT secret env

Plan 24 waits on 23. It is alone because it edits the same startup files as 23.

### 24 — JWT secret env

- Plan: `24-jwt-secret-env.md`
- Rows: R4, R5, R6
- Runs after: 23
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/api/src/lib/startup/validation.ts`
  - `apps/management-api/src/lib/startup/validation.ts`

## Phase 6 — Retention days env

Plan 25 waits on 24. It is alone because it edits the same startup files as 24.

### 25 — Retention days env

- Plan: `25-retention-days-env.md`
- Rows: R4, R5, R6
- Runs after: 24
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/management-api/src/lib/startup/validation.ts`
  - `apps/workers/src/lib/startup/validation.ts`

## Phase 7 — Exact true or false env

Plan 26 waits on 25. It is alone because it edits the same startup files as 25.

### 26 — Exact true or false env

- Plan: `26-exact-true-false-env.md`
- Rows: R4, R5, R6
- Runs after: 25
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/web/scripts/validate-env.ts`
  - `apps/management-web/scripts/validate-env.ts`

## Phase 8 — Prometheus env, then archive

Plan 27 waits on 26. It is alone, so it also archives the set and carries the cumulative verification. Every release scratchpad in the set is none, so nothing is appended to `release-notes/scratchpad.md`.

### 27 — Prometheus and OpenTelemetry env

- Plan: `27-prometheus-otel-env.md`
- Rows: R4, R5, R6
- Runs after: 26
- Model: Cursor Grok 4.7 · Reasoning: extra high
- Files:
  - `packages/helpers-config/src/startupValidation.ts`
  - `packages/helpers-config/src/startupValidation.test.ts`
  - `apps/api/src/lib/startup/validation.ts`
  - `apps/management-api/src/lib/startup/validation.ts`
  - `apps/web/scripts/validate-env.ts`
  - `apps/management-web/scripts/validate-env.ts`

## Verification

The operator runs tests once, after Phase 8. Plan 27's prompt lists the commands. No earlier prompt asks for them.

Unit tests cover the extractions. Web and management-web screenshot reports cover the screens whose components moved. Mobile Maestro covers the screens that changed and already have a flow. Plan 140 adds no Maestro flow. The feed-status line text stays covered by `packages/helpers` unit tests. The public API suite stays out: no route, status, or response body changes.
