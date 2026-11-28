# Pre-beta code tidy — copy-pasta prompts

## Execution rules

Phases are sequential. Wait for every prompt in a phase to finish before the next phase starts.

Prompts under one heading run at the same time. Their files are disjoint. A prompt edits only the files in its plan.

Do not run phases at the same time.

## How to use

1. Select **Cursor model** and **Reasoning** in the Cursor UI for the prompt you paste. Fast stays off.
2. Run one phase, wait until every prompt in it has finished, then start the next phase.
3. Phase 1 is 27 prompts at once. Phases 2 and 3 are several prompts at once. Phases 4 through 8 are one prompt each.
4. The operator runs verification once, from the commands in the Phase 8 prompt. Earlier prompts do not ask for it.

**Optional — run the set unattended (Root tab):**
`./scripts/abcplan/run.sh run pre-beta-code-tidy`. It passes `--parallel`, runs every pending prompt under the first pending heading, and stops at the first blocker.

**Optional — one chat runs the whole set:** paste
`Orchestrate .llm/plans/active/pre-beta-code-tidy/ with .cursor/prompts/plan-orchestrator.md.`
(Cursor Grok 4.7 · medium). It stops at the first blocker. Use the prompts below instead when
you want to read each result before the next prompt starts.

## Model mix

Every prompt is Cursor Grok 4.7. Opus 5.5 and Codex 5.3 are unused.

| Phase | Prompt | Reasoning | Why |
| --- | --- | --- | --- |
| 1 | 20 — Validation summary | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 30 — Notification link message types | high | Same-contract extraction with the choices already written down |
| 1 | 31 — Description link href | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 33 — Plain object guard | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 50 — Configured theme selection | high | Same-contract extraction with the choices already written down |
| 1 | 60 — Add by RSS indexed items page | high | Same-contract extraction with the choices already written down |
| 1 | 61 — Add by RSS guid normalize | high | Same-contract extraction with the choices already written down |
| 1 | 70 — TypeORM query result readers | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 71 — Playlist list query helpers | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 80 — Shared channel and item tag mappers | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 100 — Runtime config sidecar shell | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 120 — Catalog likes batch | high | Same-contract extraction with the choices already written down |
| 1 | 121 — Subscribed directory sort options | high | Same-contract extraction with the choices already written down |
| 1 | 122 — AV category list search params | high | Same-contract extraction with the choices already written down |
| 1 | 123 — Music channel list search params | high | Same-contract extraction with the choices already written down |
| 1 | 130 — Parse id param | high | Same-contract extraction with the choices already written down |
| 1 | 140 — Podcast settings feed status lines | medium | Mechanical switch in one or two files |
| 1 | 150 — Plain object row guard | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 1 | 160 — Subscribed item nodes | high | Same-contract extraction with the choices already written down |
| 1 | 161 — Core subscribed item page | high | Same-contract extraction with the choices already written down |
| 1 | 162 — Common item list nodes | high | Same-contract extraction with the choices already written down |
| 1 | 163 — Common channel list nodes | high | Same-contract extraction with the choices already written down |
| 1 | 164 — Core channel list item | high | Same-contract extraction with the choices already written down |
| 1 | 165 — Core channel page list | high | Same-contract extraction with the choices already written down |
| 1 | 170 — API key expiration choice label | high | Same-contract extraction with the choices already written down |
| 1 | 171 — Stats range menu label keys | high | Same-contract extraction with the choices already written down |
| 1 | 173 — Mobile non-empty trimmed string | high | Same-contract extraction with the choices already written down |
| 2 | 21 — Startup validation display | medium | Mechanical switch in one or two files |
| 2 | 32 — Non-empty trimmed string | high | Same-contract extraction with the choices already written down |
| 2 | 51 — Global error translation hook | high | Same-contract extraction with the choices already written down |
| 2 | 81 — Shared remote item field mapper | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 2 | 151 — Worker non-empty trimmed string | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 2 | 172 — Add by RSS artist album guid | high | Same-contract extraction with the choices already written down |
| 2 | 180 — ORM query rows export | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 3 | 22 — User agent format | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 3 | 152 — Worker command option | high | Same-contract extraction with the choices already written down |
| 3 | 181 — ORM statement row count export | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 4 | 23 — Bucket storage env | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 5 | 24 — JWT secret env | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 6 | 25 — Retention days env | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 7 | 26 — Exact true or false env | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |
| 8 | 27 — Prometheus and OpenTelemetry env | extra high | Startup env, ORM query shape, parser fields, or a new package on the build path |

## Phase 1 — Independent extractions

No plan in this phase lists another plan under ## Runs after. File lists are disjoint, including root `package.json` and `package-lock.json` (plan 100 only) and `release-notes/scratchpad.md` (nobody; every scratchpad is none).

Files each prompt owns:

- **20** — `packages/helpers-config/src/startupValidation.ts`, `packages/helpers-config/src/startupValidation.test.ts`, `apps/api/src/lib/startup/validation.ts`, `apps/management-api/src/lib/startup/validation.ts`, `apps/workers/src/lib/startup/validation.ts`, `apps/web/scripts/validate-env.ts`, `apps/management-web/scripts/validate-env.ts`
- **30** — `packages/helpers/src/lib/appRoutes.ts`, `packages/helpers/src/lib/notificationDestination.ts`, `packages/helpers/src/lib/accountNotificationLine.ts`
- **31** — `packages/helpers/src/lib/descriptionMarkdown.ts`, `packages/helpers/src/lib/descriptionDocument.ts`
- **33** — `packages/helpers/src/lib/accountPlaybackStream.ts`, `packages/helpers/src/lib/accountEventStream.ts`
- **50** — `packages/ui/src/lib/uiTheme/configuredTheme.ts`, `packages/ui/src/lib/uiTheme/configuredTheme.test.ts`, `packages/ui/src/index.ts`, `apps/management-web/src/utils/uiTheme.ts`, `apps/web/src/utils/localSettings/uiTheme.ts`, `apps/management-web/src/components/ManagementThemeSwitcher/ManagementThemeSwitcher.tsx`, `apps/web/src/components/Settings/Panels/SettingsGeneral/SettingsThemeSelector.tsx`
- **60** — `apps/web/src/components/AddByRSS/List/indexedItemsPage.ts`, `apps/web/src/components/AddByRSS/List/indexedItemsPage.test.ts`, `apps/web/src/components/AddByRSS/List/AddByRSSIndexedItemsPageClient.tsx`, `apps/web/src/app/add-by-rss/page.tsx`, `apps/web/src/components/AddByRSS/List/AddByRSSEpisodesPageClient.tsx`, `apps/web/src/components/AddByRSS/List/AddByRSSTracksPageClient.tsx`
- **61** — `packages/helpers/src/lib/addByRSS/guid.ts`, `packages/helpers/src/lib/addByRSS/guid.test.ts`, `packages/helpers/src/index.ts`, `apps/web/src/utils/addByRSS/listedFeeds.ts`, `apps/web/src/utils/addByRSS/listedFeeds.test.ts`, `apps/web/src/utils/addByRSS/remoteItemRefs.ts`, `apps/web/src/utils/addByRSS/publisherLinks.ts`, `apps/web/src/utils/addByRSS/artistPageAddByRss.ts`, `apps/web/src/utils/addByRSS/actions.ts`, `apps/mobile/src/lib/addByRss/publisherRefs.ts`
- **70** — `packages/orm/src/lib/queryResultRows.ts`, `packages/orm/src/lib/queryResultRows.test.ts`, `packages/orm/src/services/account/accountApiKey.ts`, `packages/orm/src/services/account/accountSession.ts`, `packages/orm/src/services/account/accountSecondFactorStore.ts`, `packages/orm/src/services/accountContentLog.ts`, `packages/orm/src/services/archivedFollowConversion.ts`, `packages/orm/src/services/archiver.ts`, `packages/orm/src/services/stats/statsPopularityRefresh.ts`, `packages/orm/src/services/stats/statsDailyDevSeed.ts`
- **71** — `packages/orm/src/services/playlist/playlistListQueryHelpers.ts`, `packages/orm/src/services/playlist/playlistListQueryHelpers.test.ts`, `packages/orm/src/services/playlist/playlist.ts`, `packages/orm/src/services/playlist/playlistTag.ts`, `packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts`
- **80** — `packages/parser-mapping/src/compat/partytime/sharedTagMappers.ts`, `packages/parser-mapping/src/compat/partytime/sharedTagMappers.test.ts`, `packages/parser-mapping/src/compat/partytime/channel.ts`, `packages/parser-mapping/src/compat/partytime/item.ts`
- **100** — `packages/runtime-config-sidecar/package.json`, `packages/runtime-config-sidecar/tsconfig.json`, `packages/runtime-config-sidecar/src/index.ts`, `packages/runtime-config-sidecar/src/runtimeConfigSidecar.ts`, `packages/runtime-config-sidecar/src/runtimeConfigSidecar.test.ts`, `apps/web/sidecar/package.json`, `apps/web/sidecar/src/server.ts`, `apps/management-web/sidecar/package.json`, `apps/management-web/sidecar/src/server.ts`, `package.json`, `package-lock.json`
- **120** — `apps/web/src/hooks/useCatalogLikesBatch.ts`, `apps/web/src/hooks/useLikesItemBatch.ts`, `apps/web/src/hooks/useLikesClipBatch.ts`, `apps/web/src/hooks/__tests__/useCatalogLikesBatch.test.tsx`
- **121** — `apps/web/src/utils/dropdownMenuItems.ts`, `apps/web/src/utils/dropdownMenuItems.test.ts`, `apps/web/src/app/_media-lists/podcasts/PodcastsPageDropdownConfig.ts`, `apps/web/src/app/_media-lists/artists/ArtistsPageDropdownConfig.ts`, `apps/web/src/app/_media-lists/albums/AlbumsPageDropdownConfig.ts`, `apps/web/src/app/profiles/ProfilesPageDropdownConfig.ts`
- **122** — `apps/web/src/app/_media-lists/avCategoryListSearchParams.ts`, `apps/web/src/app/_media-lists/avCategoryListSearchParams.test.ts`, `apps/web/src/app/_media-lists/episodes/episodesListSsr.ts`, `apps/web/src/app/_media-lists/clips/clipsListSsr.ts`
- **123** — `apps/web/src/app/_media-lists/musicChannelListSearchParams.ts`, `apps/web/src/app/_media-lists/musicChannelListSearchParams.test.ts`, `apps/web/src/app/_media-lists/artists/artistsListSsr.ts`, `apps/web/src/app/_media-lists/albums/albumsListSsr.ts`
- **130** — `apps/management-api/src/lib/params.ts`, `apps/management-api/src/lib/params.test.ts`, `apps/management-api/src/routes/users.ts`, `apps/management-api/src/routes/feeds.ts`, `apps/management-api/src/routes/feedRemoteStubs.ts`, `apps/management-api/src/routes/feedMergeReview.ts`, `apps/management-api/src/routes/database.ts`, `apps/management-api/src/routes/stats.ts`, `apps/management-api/src/routes/admins.ts`
- **140** — `apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx`
- **150** — `apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts`, `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLoopLib.ts`, `apps/workers/src/commands/orm/v4Rehearsal/rehearsalPhaseHandlers.ts`, `apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.ts`, `apps/workers/src/commands/orm/v4Rehearsal/rehearsalLog.test.ts`, `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts`, `apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts`
- **160** — `apps/web/src/components/Subscribed/SubscribedItemNodes.tsx`, `apps/web/src/components/Subscribed/SubscribedItemNodes.test.tsx`, `apps/web/src/components/Subscribed/SubscribedEpisodeNodes.tsx`, `apps/web/src/components/Subscribed/SubscribedTrackNodes.tsx`
- **161** — `apps/web/src/components/Core/CoreSubscribedItemPage.tsx`, `apps/web/src/components/Core/CoreSubscribedItemPage.test.tsx`, `apps/web/src/components/Core/Podcast/Episodes/CoreEpisodes.tsx`, `apps/web/src/components/Core/Artist/Album/Track/CoreTracks.tsx`
- **162** — `apps/web/src/components/Common/Item/CommonItemListNodes.tsx`, `apps/web/src/components/Common/Item/CommonItemListNodes.test.tsx`, `apps/web/src/components/Common/Podcast/Episode/CommonEpisodeNodes.tsx`, `apps/web/src/components/Common/Artist/Album/Track/CommonTrackNodes.tsx`
- **163** — `apps/web/src/components/Common/CommonChannelListNodes.tsx`, `apps/web/src/components/Common/CommonChannelListNodes.test.tsx`, `apps/web/src/components/Common/Podcast/CommonPodcastNodes.tsx`, `apps/web/src/components/Common/Artist/CommonArtistNodes.tsx`, `apps/web/src/components/Common/Artist/Album/CommonAlbumNodes.tsx`
- **164** — `apps/web/src/components/Core/coreChannelListItem.ts`, `apps/web/src/components/Core/coreChannelListItem.test.tsx`, `apps/web/src/components/Core/Podcast/CorePodcastRow.tsx`, `apps/web/src/components/Core/Podcast/CorePodcastGridNode.tsx`, `apps/web/src/components/Core/Artist/CoreArtistRow.tsx`, `apps/web/src/components/Core/Artist/CoreArtistGridNode.tsx`, `apps/web/src/components/Core/Artist/Album/CoreAlbumRow.tsx`, `apps/web/src/components/Core/Artist/Album/CoreAlbumGridNode.tsx`
- **165** — `apps/web/src/components/Core/CoreChannelPageList.tsx`, `apps/web/src/components/Core/CoreChannelPageList.test.tsx`, `apps/web/src/components/Core/Artist/CoreArtists.tsx`, `apps/web/src/components/Core/Artist/Album/CoreAlbums.tsx`, `apps/web/src/components/Core/Podcast/CorePodcasts.tsx`
- **170** — `apps/mobile/src/screens/more/accountApiKeyRows.ts`, `apps/mobile/src/screens/more/accountApiKeyRows.test.ts`, `apps/mobile/src/screens/more/MoreSettingsDeveloperCreateScreen.tsx`, `apps/mobile/src/screens/more/MoreSettingsDeveloperExpirationScreen.tsx`
- **171** — `apps/mobile/src/screens/browse/browseTypes.test.ts`, `apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx`, `apps/mobile/src/screens/album/AlbumDetailScreen.tsx`, `apps/mobile/src/screens/library/LibraryPlaylistsScreen.tsx`
- **173** — `apps/mobile/src/lib/rows/homeRowMappers.test.ts`, `apps/mobile/src/lib/rows/homeRowMappers.ts`, `apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.test.ts`, `apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.ts`, `apps/mobile/src/screens/home/homeFeedData.test.ts`, `apps/mobile/src/screens/home/homeFeedData.ts`

- [x] **20 — Validation summary**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/20-validation-summary.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **30 — Notification link message types**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/30-notification-link-message-types.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **31 — Description link href**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/31-description-link-href.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **33 — Plain object guard**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/33-plain-object-guard.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **50 — Configured theme selection**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/50-configured-theme-selection.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **60 — Add by RSS indexed items page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/60-add-by-rss-indexed-items-page.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **61 — Add by RSS guid normalize**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/61-add-by-rss-guid-normalize.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **70 — TypeORM query result readers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/70-typeorm-query-result-readers.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **71 — Playlist list query helpers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/71-playlist-list-query-helpers.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **80 — Shared channel and item tag mappers**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/80-share-channel-item-tag-mappers.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **100 — Runtime config sidecar shell**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/100-runtime-config-sidecar-shell.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **120 — Catalog likes batch**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/120-catalog-likes-batch.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **121 — Subscribed directory sort options**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/121-subscribed-directory-sort-options.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **122 — AV category list search params**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/122-av-category-list-search-params.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **123 — Music channel list search params**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/123-music-channel-list-search-params.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **130 — Parse id param**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/130-parse-id-param.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **140 — Podcast settings feed status lines**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/pre-beta-code-tidy/140-podcast-settings-feed-status-lines.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **150 — Plain object row guard**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/150-plain-object-row-guard.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **160 — Subscribed item nodes**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/160-subscribed-item-nodes.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **161 — Core subscribed item page**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/161-core-subscribed-item-page.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **162 — Common item list nodes**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/162-common-item-list-nodes.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **163 — Common channel list nodes**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/163-common-channel-list-nodes.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **164 — Core channel list item**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/164-core-channel-list-item.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **165 — Core channel page list**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/165-core-channel-page-list.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **170 — API key expiration choice label**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/170-api-key-expiration-choice-label.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **171 — Stats range menu label keys**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/171-stats-range-menu-label-keys.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **173 — Mobile non-empty trimmed string**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/173-mobile-non-empty-trimmed-string.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 2 — After the first extractions

Each prompt waits on one Phase 1 plan and edits none of that plan's files. The seven file lists are disjoint from each other.

Files each prompt owns:

- **21** — `packages/helpers-config/src/startupValidation.test.ts`, `apps/management-api/src/lib/startup/validation.ts`
- **32** — `packages/helpers/src/lib/primitives.ts`, `packages/helpers/src/lib/guards.test.ts`, `packages/helpers/src/lib/notificationDestination.ts`, `packages/helpers/src/lib/accountNotificationLine.ts`, `packages/helpers/src/lib/podcastIndexFeedReference.ts`, `packages/helpers/src/lib/person/localCredits.ts`, `packages/helpers/src/lib/item/itemEnclosure.ts`, `packages/helpers/src/lib/image-candidates/chapterArtwork.ts`
- **51** — `packages/ui/src/hooks/useGlobalErrorTranslations.ts`, `packages/ui/src/hooks/useGlobalErrorTranslations.test.tsx`, `packages/ui/src/index.ts`, `apps/web/src/app/global-error.tsx`, `apps/management-web/src/app/global-error.tsx`
- **81** — `packages/parser-mapping/src/compat/partytime/remoteItemField.ts`, `packages/parser-mapping/src/compat/partytime/channel.remoteItemField.test.ts`, `packages/parser-mapping/src/compat/partytime/channel.ts`
- **151** — `apps/workers/src/commands/orm/v4Rehearsal/verifyAccount.ts`, `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts`, `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`, `apps/workers/src/commands/orm/v4Library/replayLegacyRowsLib.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibraryLib.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibraryApply.ts`, `apps/workers/src/commands/orm/v4Catalog/seedCatalogApply.ts`, `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts`, `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalogLib.ts`, `apps/workers/src/commands/orm/v4Catalog/seedStageCatalog.ts`, `apps/workers/src/commands/orm/v4Catalog/seedStageCatalogLib.ts`, `apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts`, `apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts`, `apps/workers/src/commands/dev/devSeedLocalUserContent.ts`
- **172** — `apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.test.ts`, `apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.ts`
- **180** — `packages/orm/src/index.ts`, `apps/management-api/src/orm/services/adminSession.ts`, `apps/management-api/src/lib/auth/adminSecondFactorStore.ts`

- [x] **21 — Startup validation display**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

```
Read and execute .llm/plans/active/pre-beta-code-tidy/21-startup-validation-display.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 20. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **32 — Non-empty trimmed string**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/32-non-empty-trimmed-string.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 30. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **51 — Global error translation hook**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/51-global-error-translation-hook.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 50. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **81 — Shared remote item field mapper**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/81-share-remote-item-field-mapper.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 80. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **151 — Worker non-empty trimmed string**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/151-non-empty-trimmed-string.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 150. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **172 — Add by RSS artist album guid**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/172-add-by-rss-artist-album-guid.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 61. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **180 — ORM query rows export**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/180-orm-query-rows-export.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 70. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 3 — Second follow-ups

Plan 22 waits on 21. Plan 152 waits on 151. Plan 181 waits on 180 (and on 70, which finished in Phase 1). The three file lists are disjoint.

Files each prompt owns:

- **22** — `packages/helpers-config/src/startupValidation.ts`, `packages/helpers-config/src/startupValidation.test.ts`, `apps/api/src/lib/startup/validation.ts`, `apps/management-api/src/lib/startup/validation.ts`, `apps/workers/src/lib/startup/validation.ts`
- **152** — `apps/workers/src/commands/commandLineOption.ts`, `apps/workers/src/commands/commandLineOption.test.ts`, `apps/workers/src/commands/orm/v4Library/copyAccountLibrary.ts`, `apps/workers/src/commands/orm/v4Library/replayLegacyRows.ts`, `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsal.ts`, `apps/workers/src/commands/orm/v4Rehearsal/runFullRehearsalLib.ts`, `apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts`, `apps/workers/src/commands/orm/v4Catalog/seedAccountCatalog.ts`, `apps/workers/src/commands/orm/v4Catalog/importFlaggedFeeds.ts`, `apps/workers/src/commands/orm/v4Catalog/writeLegacyPodcastMap.ts`
- **181** — `packages/orm/src/index.ts`, `apps/management-api/src/orm/services/adminSession.ts`

- [x] **22 — User agent format**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/22-user-agent-format.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 21. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **152 — Worker command option**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/152-worker-command-option.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 151. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

- [x] **181 — ORM statement row count export**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/181-orm-statement-row-count-export.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plans 70 and 180. Those plans are already done. Do not edit their files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 4 — Bucket storage env

Plan 23 waits on 22. It is alone because it edits the same startup files as 22.

- [x] **23 — Bucket storage env**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/23-bucket-storage-env.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 22. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 5 — JWT secret env

Plan 24 waits on 23. It is alone because it edits the same startup files as 23.

- [x] **24 — JWT secret env**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/24-jwt-secret-env.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 23. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 6 — Retention days env

Plan 25 waits on 24. It is alone because it edits the same startup files as 24.

- [x] **25 — Retention days env**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/25-retention-days-env.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 24. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 7 — Exact true or false env

Plan 26 waits on 25. It is alone because it edits the same startup files as 25.

- [x] **26 — Exact true or false env**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/26-exact-true-false-env.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 25. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.
```

## Phase 8 — Prometheus env, then archive

Plan 27 waits on 26. It is alone, so it also archives the set and carries the cumulative verification. Every release scratchpad in the set is none, so nothing is appended to `release-notes/scratchpad.md`.

- [x] **27 — Prometheus and OpenTelemetry env**

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

```
Read and execute .llm/plans/active/pre-beta-code-tidy/27-prometheus-otel-env.md

Edit only the files listed under ## Files in that plan. Leave every other path alone.

This follows plan 26. That plan is already done. Do not edit its files.

Do not run tests. The release scratchpad is none. End with a line Release notes entry: none. Do not edit release-notes/scratchpad.md.

After that plan is done, move the whole set to completed. Do not commit.

mv .llm/plans/active/pre-beta-code-tidy .llm/plans/completed/

Do not run verification. End the response with the commands below, in fenced bash blocks, one block per terminal tab. Assume earlier prompts ran without tests.

Root tab:

npm run build:packages
npm run lint
node scripts/ci/run-workspaces.mjs --script test --workspaces packages/helpers-config packages/helpers packages/ui packages/orm packages/parser-mapping packages/runtime-config-sidecar apps/web apps/management-web apps/api apps/management-api apps/workers
npm --prefix apps/mobile run test
make e2e_test_report_scoped WEB_SPEC=e2e/artists-list-date-and-view.spec.ts,e2e/artist-page-albums-and-tracks.spec.ts,e2e/podcasts-subscribed-filter.spec.ts,e2e/media-list-chips.spec.ts,e2e/browse-directory-top.spec.ts,e2e/detail-section-chips.spec.ts,e2e/add-by-rss-artist-albums.spec.ts,e2e/add-by-rss-remote-items.spec.ts,e2e/likes-auth-and-more-menu.spec.ts,e2e/custom-themes-native-only.spec.ts,e2e/custom-themes-combo.spec.ts,e2e/custom-themes-remote-only.spec.ts,e2e/profile-content-chips.spec.ts MGMT_SPEC=e2e/settings-page.spec.ts
open .artifacts/e2e-reports/latest/index.html

Mobile Maestro tab. Mobile E2E Metro, Mobile E2E iOS, and Mobile E2E Android must already be up. Start Mobile E2E API as well when a flow calls the API. Do not put those leave-running commands in the block. See apps/mobile/e2e/HOW-TO-RUN.md.

npm run mobile:e2e:test -- settings-developer,library-playlists,album,detail-sort-prefs,add-by-rss-artist,home,add-by-rss-remote-items
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html

Leave the public API suite out. No route, status, or response body changes. Plan 140 adds no Maestro flow. The feed-status line text stays covered by the helpers unit tests in the Root block.
```
