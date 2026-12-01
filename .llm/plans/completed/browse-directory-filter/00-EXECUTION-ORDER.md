# Browse directory filter — execution order

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase edit disjoint files and run at the same time.

Every prompt is Cursor Grok 4.7. Fast stays off. Reasoning is extra high except prompts 50 and 60
(high) and Close (low). Issue 474 is already open. Do not open a second issue.

A prompt that shares a phase does not write `release-notes/scratchpad.md`. It puts that plan's
entry in its final message under `Release notes entry`. Close runs alone and appends any of those
entries that are not already in the file. A prompt that runs alone appends its own entry.

## Phase 1 — Contract and engine

Runs after none. Three prompts.

- **10** `10-browse-directory-filter-contract.md`. Rows R3, R4, R5, R18, R22, R23, R26, R27, R28, R30.
  Owns `packages/helpers/src/lib/browseDirectoryFilter.ts`, its test, `packages/helpers/src/index.ts`, `packages/helpers/package.json`, and the consumer catalog files in that plan (en-US, es, fr, el-GR originals, and the es, fr, and el-GR overrides). Release scratchpad is none.
- **20** `20-directory-filter-engine-host.md`. Rows R1, R6, R11, R21, R29.
  Owns the directory-filter Docker compose, Kubernetes process manifests, secret generators, makefiles, local-env scripts, and the k8s docs and skill listed in that plan. Does not edit app env files.
- **21** `21-directory-filter-engine-client.md`. Rows R6, R11, R19, R29.
  Owns `packages/directory-filter-engine/`, the root `package.json` and `package-lock.json`, API and workers package wiring, base `api.env` and `workers.env`, the cron and ops secret patches, and the build-order docs listed in that plan. Does not add `DIRECTORY_FILTER_ENGINE` or `DIRECTORY_FILTER_URL` to the alpha overlays.

No shared path between these three. Catalog files stay with 10. The process manifests stay with 20. The client and app env stay with 21.

## Phase 2 — Directory index

- **30** `30-directory-filter-index.md`. Runs after 10 and 21. Rows R2, R16, R17, R24, R25, R30.
  Owns `packages/directory-filter-index/`, the orm note module, workers reconcile and scheduled-job wiring, and `packages/worker-commands/src/registry.ts`.
  Also edits the root `package.json`, `package-lock.json`, API and workers package files, Dockerfiles, `src/index.ts`, and the three build-order docs that plan 21 already edited. Keep plan 21's edits.
  Runs alone, so it appends its own scratchpad entry.

## Phase 3 — Index hooks and query switch

Runs after 30. Four prompts. Plan 40 also runs after 10 and 21, which are already done.

- **31** `31-directory-filter-feed-hooks.md`. Rows R2, R16, R17, R24, R25.
  Owns `packages/orm/src/services/feed/feedPolicy.ts`, `feed.ts`, `packages/orm/src/services/channel/applyChannelMerge.ts`, `channel.ts`, `packages/orm/src/services/item/item.ts`, `packages/orm/src/services/liveItem/liveItem.ts`, `packages/orm/src/services/clip.ts`, `packages/parser/src/lib/rss/parser.ts`, and `apps/api/src/test/directory-filter-feed-index.integration.test.ts`.
- **32** `32-directory-filter-playlist-hooks.md`. Rows R2, R16, R24, R25.
  Owns `packages/orm/src/services/playlist/playlist.ts` and `apps/api/src/test/directory-filter-playlist-index.integration.test.ts`.
- **34** `34-directory-filter-account-hooks.md`. Rows R2, R16, R24, R25.
  Owns `packages/orm/src/services/account/account.ts`, `accountProfile.ts`, and `apps/api/src/test/directory-filter-account-index.integration.test.ts`.
- **40** `40-directory-filter-query.md`. Rows R2, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R20, R30.
  Owns `apps/api/src/lib/directoryFilter/query.ts` and its test, `apps/api/src/lib/validation/querySchemas.ts`, `apps/api/src/controllers/person.ts`, `apps/api/openapi.yml` (the shared parameter only), `packages/orm/src/lib/directoryFilterTerm.ts` and its test, `packages/orm/src/services/person/person.ts`, `apps/api/src/test/person-directory.integration.test.ts`, and `packages/helpers-requests/src/api/queryParams.ts`.

Release scratchpad: 31, 32, and 34 are none. 40 defers its entry to the final message.

## Phase 4 — Person notes and channel lists

Runs after phase 3. Two prompts. 33 runs after 30 and 31. 41 runs after 31 and 40.

- **33** `33-directory-filter-person-hooks.md`. Rows R2, R16, R24, R25.
  Owns `packages/orm/src/services/person/personCreditSync.ts` and `apps/api/src/test/directory-filter-person-index.integration.test.ts`. Does not edit `person.ts`. Release scratchpad is none.
- **41** `41-directory-filter-channels.md`. Rows R2, R7, R8, R30.
  Owns `packages/orm/src/services/channel/channel.ts` (list method only; keep plan 31's notes), `statsPopularityChannel.ts`, `apps/api/src/controllers/channel.ts`, `packages/helpers-requests/src/api/channel/channel.ts`, `apps/api/openapi.yml` (this plan's operations only), and `apps/api/src/test/directory-filter-channel-query.integration.test.ts`.
  Defers its scratchpad entry because this phase has two prompts.

## Phase 5 — Item lists

- **42** `42-directory-filter-items.md`. Runs after 31 and 40. Rows R2, R7, R8, R30.
  Owns `packages/orm/src/services/item/item.ts`, `statsPopularityItem.ts`, `apps/api/src/controllers/item.ts`, `apps/api/src/controllers/liveItem.ts`, the item and live-item request helpers, `apps/api/openapi.yml` (this plan's operations only), and `apps/api/src/test/directory-filter-item-query.integration.test.ts`.
  Runs alone. Appends its own scratchpad entry. Serial because `apps/api/openapi.yml` is shared with 40, 41, 43, 44, and 45.

## Phase 6 — Clip lists

- **43** `43-directory-filter-clips.md`. Runs after 31 and 40. Rows R2, R7, R8, R30.
  Owns `packages/orm/src/services/clip.ts` (list method only; keep plan 31's notes), `statsPopularityClip.ts`, `apps/api/src/controllers/clip.ts`, `packages/helpers-requests/src/api/clip/clip.ts`, `apps/api/openapi.yml` (this plan's operations only), and `apps/api/src/test/directory-filter-clip-query.integration.test.ts`.
  Runs alone. Appends its own scratchpad entry.

## Phase 7 — Playlist lists

- **44** `44-directory-filter-playlists.md`. Runs after 32 and 40. Rows R2, R7, R8.
  Owns `packages/orm/src/services/playlist/playlist.ts` (list method only; keep plan 32's notes), `statsPopularityPlaylist.ts`, `apps/api/src/controllers/playlist/playlist.ts`, `apps/api/src/lib/validation/querySchemas.ts` (extend plan 40's schema), `packages/helpers-requests/src/api/playlist/playlist.ts`, `apps/api/openapi.yml` (this plan's operations only), and `apps/api/src/test/directory-filter-playlist-query.integration.test.ts`.
  Runs alone. Appends its own scratchpad entry. Also serial with 40 on `querySchemas.ts`.

## Phase 8 — Account lists

- **45** `45-directory-filter-accounts.md`. Runs after 34 and 40. Rows R2, R7, R8.
  Owns `packages/orm/src/services/account/account.ts` (list method only; keep plan 34's notes), `statsPopularityAccount.ts`, `apps/api/src/controllers/account/account.ts`, `packages/helpers-requests/src/api/account/account.ts`, `packages/helpers-requests/src/api/queryParams.ts` (keep plan 40's `q` fields), `apps/api/openapi.yml` (this plan's operations only), and `apps/api/src/test/directory-filter-account-query.integration.test.ts`.
  Runs alone. Appends its own scratchpad entry. Also serial with 40 on `queryParams.ts`.

## Phase 9 — Website and mobile Browse

Runs after 10, 40, 41, 42, 43, 44, and 45. Two prompts.

- **50** `50-website-browse-directory-filter.md`. Rows R2, R3, R4, R18, R22, R23, R26, R28, R30.
  Owns the website files in that plan, including `apps/web/e2e/browse-directory-search.spec.ts`. Does not edit mobile, catalogs, or `packages/helpers`.
- **60** `60-mobile-browse-directory-filter.md`. Rows R2, R3, R4, R18, R22, R23, R26, R28, R30.
  Owns `apps/mobile/src/screens/browse/` files listed in that plan and `apps/mobile/e2e/browse.yaml`. Does not edit web, catalogs, or `packages/helpers`.

Both defer scratchpad entries. Neither archives the set.

## Phase 10 — Archive

- **Close**. Runs alone, after 50 and 60.
  Appends any missing scratchpad entries, moves `.llm/plans/active/browse-directory-filter/` to `.llm/plans/completed/browse-directory-filter/`, and ends with the cumulative verification for the whole set. Does not edit product source. Does not post or close issue 474.

## Why these prompts are not in one phase

- Plans 21 and 30 both edit the root package files, API and workers package files, Dockerfiles, `src/index.ts`, and the build-order docs.
- Plans 31 and 41 both edit `packages/orm/src/services/channel/channel.ts`. Plans 31 and 42 both edit `item.ts`. Plans 31 and 43 both edit `clip.ts`.
- Plans 32 and 44 both edit `playlist.ts`. Plans 34 and 45 both edit `account.ts`.
- Plans 40, 41, 42, 43, 44, and 45 all edit `apps/api/openapi.yml`.
- Plan 44 also edits `querySchemas.ts` after plan 40. Plan 45 also edits `queryParams.ts` after plan 40.
- Plan 33 runs after plan 31 because plan 31 adds the parser flush that plan 33's notes rely on.
- `release-notes/scratchpad.md` is not edited by a prompt that shares its phase.

## Rows

Every ledger row maps to at least one plan. R1 is 20. R9, R10, R12, R13, R14, R15, and R20 are 40. R19 is 21. R21 is 20. R27 is 10. The rest are listed on the prompts above.
