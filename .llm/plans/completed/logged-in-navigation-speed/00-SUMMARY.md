# Logged-in navigation speed — summary

Models and run order: `COPY-PASTA.md` and `00-EXECUTION-ORDER.md`. Request and operator answers:
`00-REQUEST.md`.

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — every plan in this set records it. Related, not covered:
[#386](https://github.com/podverse/podverse/issues/386).

## Requirement ledger

Rows R1–R12 quote the first message, R13–R18 the second message, R19–R23 the operator answers,
and R24–R34 the investigation directions in `00-REQUEST.md` § Orientation ("planners decide": the
owning plan adopts the direction or states why it drops it). "(all areas)" rows are constraints
every plan honors and lists under `## Rows` when it touches them.

- **R1** (area E) "click around some of the podcasts on the Browse and Subscribed screen" (logged in; measurements are in § Orientation) — Plan: 50 (report in `00-REPORT.md`)
- **R2** (area E) "i also want you to do these tests for non-logged in users" — Plan: 50 (report in `00-REPORT.md`)
- **R3** (area A) "there must be some heavier or synchronous blocking operations happening for logged in users" — Plan: 10
- **R4** (area A) "we want to improve this user experience" — Plan: 10, 12, 13
- **R5** (area C) "we want to improve it for web and mobile if there is overlapping patterns that are leading to these problems" — Plan: 30, 31, 32, 33, 34, 35
- **R6** (area A) "can you think of any graceful and efficient ways to handle what problem we're looking at?" — Plan: 10
- **R7** (area A) "Is there something blocking the logged in users that can be reasonably worked around?" — Plan: 10, 12
- **R8** (area E) "create a report document that outlines some of the timing differences between logged in and not logged in" — Plan: 50 (report in `00-REPORT.md`)
- **R9** (area E) "outline the theories as to what is causing the slowdown" — Plan: 50 (report in `00-REPORT.md`)
- **R10** (area E) "outline the proposed solutions for it" — Plan: 50 (report in `00-REPORT.md`)
- **R11** (area E) "If you think running it in localhost will be important for testing, then provide guidance on doing that." — Plan: 50 (report in `00-REPORT.md`)
- **R12** (area E) "looking at how logged in versus non logged in is handled differently for navigating subscribed and browse podcast pages when you click into the podcast detail view" — Plan: 50 (report in `00-REPORT.md`)
- **R13** (all areas) "create a plan that thoroughly goes through the fixes that can improve this" — Plan: every plan (10–13, 20, 21, 30–35, 40, 50)
- **R14** (area A) "consider how the code is structured to make sure the changes you make are consistent" — Plan: 10, 11
- **R15** (area E) "and repeatable" (new pages follow the same pattern without re-deriving it) — Plan: 50
- **R16** (all areas) "without user experience problems being introduced or degradations" — Plan: 10–13, 20, 21, 30–35, 40
- **R17** (area E) "if there's any ABC memory guidance that should be updated in this process, we want to address that as well" — Plan: 50 (web guidance), 30 (mobile auth-refresh rule)
- **R18** (all areas) "only use the minimum model that is required to reliably do this work ... we can use Claude models. If it is really important and needed." — Plan: every plan's model line; `COPY-PASTA.md` § Models (Opus 5.5 only on plan 10)
- **R19** (Close) "one plan set covering web, API (`/auth/me`), and mobile, one PR" — Plan: `COPY-PASTA.md` (one set, one branch, one PR; Close archives it)
- **R20** (area A; area D obeys) "Loading skeletons: no. Keep the current route navigation spinner and wait. ... Do not add `loading.tsx` files in this set." — Plan: 12, 40
- **R21** (area A) "Queue summary in the root layout: keep it server-rendered, run it in parallel with the other layout calls. No visible change." — Plan: 13
- **R22** (area C) "Mobile podcast screen episodes: show episodes already stored on the device right away, then update when the network sync finishes (the list may shift slightly). No spinner while stored rows exist." — Plan: 33
- **R23** (all areas) "No degradations: every login-dependent piece of UI (subscribe state, seen marks, queue markers, notification bell, terms gate, session-ended handling, membership gates) must behave exactly as before. Faster is the only visible change." — Plan: 10–13, 20, 21, 30–35, 40
- **R24** (area A) "Public pages fetch content without awaiting the session check." — Plan: 10, 11, 12
- **R25** (area A) "One cached `/auth/me` per request, shared by layout and page, replacing `check-session` + `me` (a 401 means logged out; keep `sessionEndedNotice` and terms handling)." — Plan: 10
- **R26** (area A) "Parallel content fetches on the podcast page (and the album and artist siblings if they share the shape)." — Plan: 12
- **R27** (area A) "Parallel layout calls; categories may be cached with a revalidate window." — Plan: 13 (categories not cached, D3)
- **R28** (area B) "Cheaper `/auth/me` with the same response shape (separate queries instead of one wide join, measured on real accounts)." — Plan: 20, 21
- **R29** (area D) "Server-render Subscribed rows when logged in, if they are not today." — Plan: 40
- **R30** (area D) "`/subscribed` HTML had no `/podcast/` rows when logged in; rows appeared about 2 s after load. Unconfirmed why." (question row: answer it from the code) — Plan: 40
- **R31** (area C) "Mobile: public calls without waiting on token refresh" (includes Browse directory calls through the refresh wrapper) — Plan: 30, 31, 34, 35
- **R32** (area C) "no channel reload on token refresh" — Plan: 31, 32
- **R33** (area E) "a rule or skill so new web pages follow the same session-check and parallel-fetch pattern" — Plan: 50
- **R34** (area E) "any existing abcmemory that describes the old pattern is updated" — Plan: 50
- **R35** (area D, planning step 07) "while the full subscribed list is not ready and a podcast filter term is non-empty, narrow the rows already on screen (server page or provisional merge with stored Add by RSS feeds) by that term right away, with the results count and the no-matches message blank and no spinner; when useFullSubscribedChannels is ready, switch to the complete filtered result with the counts used today." (first review, D11 reversed) — Plan: 40

## Areas

### Area A — Web server-render session check and its callers

- **Rows:** R3, R4, R6, R7, R14, R20, R21, R24, R25, R26, R27 (and R13, R16, R18, R23).
- **Plan number block:** 10–19.
- **Wave:** 1 (step 02). **Depends on:** no other area.
- **Starts from:** `apps/web/src/utils/auth/ssrAuth.ts` (`getSSRAuthState`, `getSSRAuthService`,
  neither in React `cache()`); `apps/web/src/lib/seo/fetchers.ts` (`getSsrApiRequestService`
  awaits `getSSRAuthService`); `apps/web/src/app/layout.tsx` (`/auth/me`, queue summary,
  categories in sequence); `apps/web/src/app/podcast/[channel_id]/page.tsx`, `album/[channel_id]`,
  `artist/[channel_id]`; `apps/web/src/app/_media-lists/mediaListSsr.ts`;
  `apps/web/src/utils/redirect/permanentRedirectIfMerged.ts`; `apps/web/src/proxy.ts`; and every
  other `getSSRAuthService` / `getSSRAuthState` caller (history, my-profile, notifications,
  person, playlists, profile, profiles, queues, takedown-notice, `lib/embed/fetchEmbedListData.ts`,
  `lib/embed/resolveEmbedDemoShowcase.ts`).
- **Shares with other areas:** `mediaListSsr.ts` and its return shape (area D reads it and edits
  the list loaders that consume it). Web E2E specs for podcast, Browse, and Subscribed (area D may
  update the Subscribed spec). Area A does not edit `.cursor/**` guidance; area E owns it.
- **Scope note:** the session check, the shared per-request `/auth/me`, the layout's parallel
  calls, and the parallel content fetches on the pages area A already edits for the session
  change. Plans split per **one change per plan** (for example the helper and its callers, the
  layout, the detail pages).

### Area B — API `/auth/me` cost

- **Rows:** R28 (and R13, R16, R18, R23).
- **Plan number block:** 20–29.
- **Wave:** 1 (step 03). **Depends on:** no other area.
- **Starts from:** `apps/api/src/controllers/account/account.ts` (`getLoggedInAccount`,
  `accountFullRelations`, the metaboost sender lookup); `apps/api/src/lib/auth/index.ts`
  (`verifyTokenAndMembership`); the ORM account service it calls; API integration tests for
  `/auth/me`.
- **Shares with other areas:** none by file. The response shape is a contract read by web (area A)
  and mobile (area C, which may store it on device): it must not change
  (**dto-changes-are-device-data-migrations**).

### Area C — Mobile navigation into podcast screens

- **Rows:** R5, R22, R31, R32 (and R13, R16, R18, R23).
- **Plan number block:** 30–39.
- **Wave:** 1 (step 04). **Depends on:** no other area.
- **Starts from:** `apps/mobile/src/auth/authRequestWithRefresh.ts` (`ensureFreshAccessToken`
  before bearer calls, about lines 441–452); `apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx`
  (`loadChannel` depends on `accessToken`; soundbite SQLite probe before the channel GET);
  `apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx` (`isInitialLoading` until
  sync finishes); `apps/mobile/src/screens/browse/BrowseScreen.tsx` and `browseFeedData.ts`;
  `apps/mobile/src/auth/AuthProvider.tsx`.
- **Shares with other areas:** none by file. Mobile guidance (for example **mobile-data-layer**)
  is edited by area C only when its plan changes the pattern that guidance describes; area E
  covers the web guidance.

### Area D — Web Subscribed list rows on first render

- **Rows:** R29, R30 (and R13, R16, R18, R20, R23).
- **Plan number block:** 40–49.
- **Wave:** 2 (step 05). **Depends on:** area A (plans 10–19), because the list loaders consume
  `getMediaListSsr` and area A changes how it checks the session.
- **Starts from:** `apps/web/src/app/subscribed/subscribedPage.tsx`; the `_media-lists` loaders it
  calls (`loadPodcastsListProps` and siblings, shared with Browse); `PodcastsPageClient`;
  `useChannelUnseenBadges`; `apps/web/src/app/browse/page.tsx` for comparison.
- **Shares with other areas:** `mediaListSsr.ts` (area A owns edits to it; area D reads area A's
  plans first and edits it only through a plan that runs after area A's). The Subscribed E2E spec.

### Area E — Report and guidance

- **Rows:** R1, R2, R8, R9, R10, R11, R12, R15, R17, R33, R34 (and R13, R18).
- **Plan number block:** 50–59. The report itself is `00-REPORT.md` in this set, written by the
  planning step (it is a deliverable of the request, not an implementation plan).
- **Wave:** 2 (step 06). **Depends on:** areas A, B, C (plans 10–39), because the report's
  proposed solutions and the guidance describe the pattern those plans set. Area D runs in the
  same wave; the report cites area D's rows and block (40–49) rather than its plan files.
- **Starts from:** `00-REQUEST.md` § Orientation (measurements, timing snippet, code claims to
  re-check); `.cursor/skills/web/01-component-patterns.md`, `02-api-data-fetching.md`, and
  `09-performance-optimization.md` (repo-only files that show `await getSSRAuthService()` before
  content fetches); `.cursor/rules/rule-index.mdc` for a scoped-rule entry.
- **Shares with other areas:** the web guidance files above (area E only). Shared guidance in
  `llm-guidance/` is a separate repo commit; the plan says which repo each edit goes to.

## Waves

| Wave | Step | Area | Planning model |
| --- | --- | --- | --- |
| 1 | 02 | A — web session check and callers | Opus 5.5 · high |
| 1 | 03 | B — API `/auth/me` cost | Opus 5.5 · high |
| 1 | 04 | C — mobile podcast navigation | Opus 5.5 · high |
| 2 | 05 | D — web Subscribed rows on first render | Cursor Grok 4.7 · high |
| 2 | 06 | E — report and guidance | Cursor Grok 4.7 · high |

## Order

- **Second pass after the first review:** step 07 (area D) revises plan 40 for R35 only (D11
  reversed). D1–D10 keep and change no plan. Assemble runs after step 07.

## Shared files at implementation time

- `release-notes/scratchpad.md` — every plan that changes a shipped surface; Assemble applies
  **release-notes-scratchpad** § Plan prompts that run at the same time.
- `mediaListSsr.ts` — area A, then area D.
- Web E2E specs for podcast, Browse, and Subscribed — areas A and D; Assemble orders them.

## Decisions to review

Product choices the planners made that the request and operator answers did not settle. Each
item names the planning step and the plan that carries it. Steps 03 (area B) and 06 (area E)
recorded none.

First review answers (`00-REQUEST.md` § Review of the first planning pass): D1–D10 keep. D11 is
reversed and becomes R35, which step 07 plans in plan 40.

### Step 02 — area A, web server-render session check

- **D1** (plan 10) When `/auth/me` fails with something other than a 401, `getSSRAuthService`
  reports signed out, matching the root layout, which already treats any `/auth/me` failure as
  signed out. Alternative: keep today's "valid session, terms not required" result for the rare
  case where `check-session` passed and `/auth/me` failed. My Profile (redirect to `/`) and the
  profile page (rethrow) keep their current outcomes.
- **D2** (plan 10) List pages (Browse, Subscribed, playlists, profiles, queues, history) still
  wait for the session, because they use it to choose which list to request (for example
  `subscribed` versus `global`). Their two session calls become one shared `/auth/me`.
  Alternative: rework the list loaders to fetch before the session answers, a larger change in
  area D's files.
- **D3** (plan 13) Categories in the root layout are not cached. Running alongside `/auth/me`
  takes them off the signed-in critical path, and a cache window would delay category edits on
  every web pod. Alternative: an in-memory cache with a revalidate window.

### Step 04 — area C, mobile podcast navigation

- **D4** (plans 30, 31, 32) Some public lists keep waiting for a fresh token: Browse podcasts,
  albums, artists, episodes, tracks, and people, plus channel episode lists and album season
  lists. The server hides the signed-in user's excluded channels and answers archived feeds with
  that user's follow link, so an expired token would read as signed out and change the results.
  Alternative: send no bearer on every read, which is faster but changes those results.
- **D5** (plan 34) The remaining token wait is cut by refreshing a token that is already due when
  the app returns from the background. Alternative: a background timer that refreshes before
  expiry, which adds refreshes and needs its own lifecycle handling.
- **D6** (plan 33) Stored episodes wait for the device's "last seen" timestamp read (a few
  milliseconds) before the early paint, so unseen dots appear with the rows. Alternative: paint
  immediately and let the dots appear a frame later.
- **D7** (plan 33) Live items are published together with the synced episodes, so the list shifts
  once after first paint. Alternative: publish live items as soon as they arrive, which can shift
  the list twice.
- **D8** (plan 32) The album screen loads the season list and live items in parallel; either
  failing still fails the load, as today. Alternative: keep them one after the other.
- **D9** (plan 35) Episode and track detail screens are included in the public-read change; clip
  detail is not, because a clip can be the owner's private clip, so it keeps the token wait.
  Alternative: limit area C to the podcast, album, and artist screens.
- **D10** (no plan) The album Tracks tab does not show stored rows first. Only the podcast episode
  list was asked for (R22), and the Tracks tab lists from the network while online. Alternative:
  a plan that applies the stored-first pattern to album tracks too.

### Step 05 — area D, web Subscribed rows on first render

- **D11** (plan 40) An active podcast filter on Subscribed does not bring the spinner back. Until
  `useFullSubscribedChannels` is ready, the unfiltered server page (or the provisional mix) stays
  on screen with the results count blank, then the list switches to the filtered slice.
  Alternative: hide that page and show the spinner for the whole walk, as the list does today.
