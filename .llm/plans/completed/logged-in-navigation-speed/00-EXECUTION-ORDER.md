# Logged-in navigation speed — execution order

Phases run in order. Wait for every prompt in a phase to finish before the next phase starts.
Prompts under one phase edit disjoint files and run at the same time.

Plan 10 is Opus 5.5 · high. Every other prompt is Cursor Grok 4.7 with Fast off; reasoning is on
each prompt in `COPY-PASTA.md`. Issue [#534](https://github.com/podverse/podverse/issues/534) is
already open. Do not open a second issue. [#536](https://github.com/podverse/podverse/issues/536)
(`apps/web/src/i18n/request.ts`) is out of scope.

Every numbered prompt shares a phase, so none writes `release-notes/scratchpad.md`. Each puts its
plan's entry in its final message under `Release notes entry`. Close runs alone and appends them.
Plan 50 has no entry.

One set, one branch, one PR (R19).

## Phase 1 — Session helper, layout, `/auth/me`, mobile contract

Runs after none. Five prompts.

- **10** `10-ssr-session-once-per-request.md`. Rows R3, R4, R6, R7, R14, R24, R25.
  Owns `apps/web/src/utils/auth/ssrAuth.ts` and `ssrAuth.test.ts`, `apps/web/src/app/my-profile/page.tsx`
  and its test, `apps/web/src/app/profile/[id_text]/page.tsx` and its test.
- **13** `13-root-layout-parallel-calls.md`. Rows R4, R21, R27.
  Owns `apps/web/src/app/layout.tsx`. Reads `getSSRAuthState`, whose return fields keep their names
  after plan 10, so it does not wait for 10.
- **20** `20-account-get-skip-complete-repair.md`. Row R28.
  Owns `packages/orm/src/services/account/account.ts`, `accountNotificationPreference.ts`, both
  tests, and `apps/api/src/test/account-settings-repair.integration.test.ts`.
- **21** `21-auth-me-relation-queries.md`. Row R28.
  Owns `apps/api/src/controllers/account/account.ts`, `apps/api/src/test/auth.test.ts`, and
  `apps/api/src/test/auth-me-relations.integration.test.ts`. Disjoint from 20; the full `/auth/me`
  speedup needs both, and both land in the same PR.
- **30** `30-mobile-public-reads-contract-and-browse.md`. Rows R5, R31 (its mobile rule edit also serves R17).
  Owns `apps/mobile/src/auth/authRequestWithRefresh.ts`, `apps/mobile/src/auth/index.ts`,
  `browseFeedData.ts` and its test, `browseCategories.ts`, `BrowseScreen.tsx`, and
  `.cursor/rules/mobile-auth-refresh-terminates.mdc`.

## Phase 2 — Web callers and detail pages, mobile screens, Subscribed paint

Runs after phase 1. Seven prompts.

- **11** `11-content-fetches-skip-session-check.md`. Runs after 10. Rows R14, R24.
  Owns `apps/web/src/lib/seo/fetchers.ts`, `apps/web/src/utils/redirect/permanentRedirectIfMerged.ts`,
  `apps/web/src/app/person/[person_id]/page.tsx`, `apps/web/src/app/takedown-notice/[podcast_index_id]/page.tsx`,
  `apps/web/src/lib/embed/fetchEmbedListData.ts`, and `resolveEmbedDemoShowcase.ts`.
- **12** `12-channel-detail-pages-parallel-fetch.md`. Runs after 10. Rows R4, R7, R20, R24, R26.
  Owns the podcast, album, and artist `[channel_id]/page.tsx` files, the new
  `apps/web/e2e/podcast-signed-in-navigation.spec.ts`, and one inserted line in
  `makefiles/local/e2e-spec-order-web.txt`.
- **31** `31-mobile-podcast-screen-public-reads.md`. Runs after 30. Rows R5, R31, R32.
  Owns `PodcastDetailScreen.tsx`, `PodcastSettingsScreen.tsx`, `usePodcastSectionRows.ts`, and
  `PodcastEpisodesSection.tsx`.
- **32** `32-mobile-album-artist-public-reads.md`. Runs after 30. Rows R5, R31, R32.
  Owns `AlbumDetailScreen.tsx` and `ArtistDetailScreen.tsx`.
- **34** `34-mobile-prime-refresh-on-foreground.md`. Runs after 30. Rows R5, R31.
  Owns `apps/mobile/src/auth/AuthProvider.tsx`, `authRequestWithRefresh.ts` (after plan 30's edits),
  and `authRequestWithRefresh.test.ts`.
- **35** `35-mobile-episode-track-detail-public-reads.md`. Runs after 30. Rows R5, R31.
  Owns `EpisodeDetailScreen.tsx`, `TrackDetailScreen.tsx`, and `useEpisodeSectionPanes.ts`.
- **40** `40-subscribed-rows-first-paint.md`. Runs after 10. Rows R20, R29, R30, R35.
  Owns `apps/web/src/utils/subscribed/subscribedListPaint.ts` and its test, the podcasts, artists,
  albums, episodes, tracks, and livestreams `*PageList.tsx` files under `apps/web/src/app/_media-lists/`,
  and `podcastsFilter.test.ts`. Its plan says it runs after none; it is placed after 10 because
  the Subscribed list reads the `canLoadPrivateSsrData` value that plan 10 now derives from the one
  cached `/auth/me`.

## Phase 3 — Stored-first episodes and web guidance

Runs after phase 2. Two prompts.

- **33** `33-mobile-podcast-episodes-stored-first.md`. Runs after 31. Rows R5, R22.
  Owns `PodcastEpisodesSection.tsx` (after plan 31's edits).
- **50** `50-web-ssr-fetch-guidance.md`. Runs after 10, 11, 12, and 13. Rows R1, R2, R8–R12, R15,
  R17, R33, R34. Owns `.cursor/rules/web-ssr-session-and-parallel-fetch.mdc`,
  `.cursor/rules/rule-index.mdc`, `.cursor/skills/web/SKILL.md`, `01-component-patterns.md`,
  `02-api-data-fetching.md`, and `09-performance-optimization.md`. All are repo-only files, not
  `llm-guidance` links. The report itself is `00-REPORT.md`, written during planning.

## Phase 4 — Archive

- **Close**. Runs alone, after 33 and 50.
  Appends every missing scratchpad entry, moves `.llm/plans/active/logged-in-navigation-speed/`
  to `.llm/plans/completed/logged-in-navigation-speed/`, and ends with the cumulative
  verification for the whole set. Does not edit product source. Does not post or close issue 534.

## Why these prompts are not in one phase

- Plans 30 and 34 both edit `apps/mobile/src/auth/authRequestWithRefresh.ts`.
- Plans 31 and 33 both edit `PodcastEpisodesSection.tsx`.
- Plans 31, 32, 34, and 35 use `requestWithoutMobileAuth`, which plan 30 adds.
- Plans 11, 12, and 40 build on the cached session helper plan 10 writes in `ssrAuth.ts`.
- Plan 50 describes the helpers as plans 10–13 leave them.
- Every plan except 50 has a release scratchpad entry. Only Close writes
  `release-notes/scratchpad.md`.

## Rows

Every ledger row maps to at least one plan; `00-SUMMARY.md` § Requirement ledger has the mapping.
R13, R16, R18, and R23 are constraints every plan lists. R19 is this set's shape (one set, one
PR). R1, R2, and R8–R12 are answered by `00-REPORT.md` and carried by plan 50.
