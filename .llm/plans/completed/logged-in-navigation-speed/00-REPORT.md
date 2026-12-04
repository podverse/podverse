# Logged-in navigation speed — report

Timings below are the alpha pass on 3 Dec 2026, recorded in `00-REQUEST.md` § Orientation.
This document re-checked the code those timings point at. It does not add a second alpha pass.

The click-through that was slow is Browse or Subscribed into a podcast page, signed in (R1) and
signed out (R2). The same shape shows up on album and artist pages, on a full document load, and
on mobile when a signed-in read waits for a token refresh.

## Timing differences

In-app navigation, same six podcasts, a few runs each. The page the link opens is measured until
its `h1` is the show title. RSC is the Next.js server-render request (`?_rsc=`).

| Path | Signed out | Signed in |
| --- | --- | --- |
| Browse → podcast | 185–303 ms (RSC 150–220 ms) | 1,408–1,870 ms (RSC 1,326–1,786 ms; first byte about 60 ms) |
| Subscribed → podcast | — | 1,131–1,931 ms |

The first byte of the signed-in RSC arrives in about 60 ms. Almost all of the 1.3–1.8 s is the
server finishing that response. No browser API call sits on the navigation.

Full document load, same tab, cookie sent versus cookie removed (medians):

| URL | Cookie sent | Cookie removed |
| --- | --- | --- |
| `/about` | 234 ms | 90 ms |
| `/browse` | 382 ms | 98 ms |
| `/podcast/nkmnJm9JXk` | 1,268 ms | 208 ms |
| `/podcast/R1OZOxgxs8` | 1,744 ms | 218 ms |

API calls from the browser (medians). `/channel/:id` does not get slower when the cookie is sent.

| Call | Median |
| --- | --- |
| `/auth/me` | 137–212 ms (about 41 ms as a 401 with no cookie) |
| `/auth/check-session` | 84 ms |
| `/queue/resources/all-by-account-abridged` | 127 ms |
| `/channel/:id` | 83–91 ms, with or without the cookie |

`/subscribed` HTML had no `/podcast/` links while signed in. The rows showed up about 2 s after
load. The code check for that is under Theories.

## What the code does

### Web: two session helpers, neither shared

`apps/web/src/utils/auth/ssrAuth.ts` exports `getSSRAuthState` and `getSSRAuthService`. Neither
is wrapped in React `cache()`.

- With no `jwt` cookie, both return immediately and make no request.
- With a cookie, `getSSRAuthState` calls `GET /auth/me` once.
- With a cookie, `getSSRAuthService` calls `GET /auth/check-session`, then loads config, then
  calls `GET /auth/me`. The page that only wanted a request client still pays both.

The API runs the same auth check for both routes (`ensureAuthenticated` with membership and
terms skipped, in `AccountController.checkIfValidAuthSession` and `getLoggedInAccount`). A
successful `/auth/me` already implies `/auth/check-session` would succeed. A 401 from either
means the session is gone. `parseAuthSessionEndedError` reads the ended-session notice off that
401.

### Web: the podcast page pays the session twice, then walks content

`apps/web/src/app/podcast/[channel_id]/page.tsx`:

1. `permanentRedirectIfMerged` returns immediately when `apps/web/src/proxy.ts` has set the
   merge-checked header. That is the normal navigation. The helper only calls
   `getSSRAuthService` when the header is absent.
2. The page calls `getSSRAuthService()` and keeps `ssrApiRequestService`. It does not read the
   session flags.
3. `getChannelForSeoPage` goes through `getSsrApiRequestService` in
   `apps/web/src/lib/seo/fetchers.ts`. That function is `cache()`-wrapped, and its body calls
   `getSSRAuthService()` again. The wrapper does not make the inner helper shared, so this is a
   second check-session and a second `/auth/me`.
4. After the channel returns, the page awaits soundbites, live items, and the episode list one
   after another, then podroll and remote items when the channel has them.

`generateMetadata` also calls `getChannelForSeoPage`. That call shares the cached fetcher with
the page. It does not add a third session run on top of the two above. The page's own
`getSSRAuthService()` is the extra run, because that function is not cached.

Album (`apps/web/src/app/album/[channel_id]/page.tsx`) has the same session pair, then live
items, the season track list, podroll, and remote items, one after another. Artist
(`apps/web/src/app/artist/[channel_id]/page.tsx`) has the same session pair (the publisher-feed
fetcher calls `getSSRAuthService` again), then podroll, then the item list.

Channel, item, item-soundbite, live-item, podroll, and remote-item GET routes register their
handlers with no auth middleware. `ChannelController.getByIdOrIdText` does not call
`ensureAuthenticated`. Sending the cookie on those reads does not add an auth check. That
matches the channel timing being the same with or without the cookie.

### Web: the root layout is a full-load cost

`apps/web/src/app/layout.tsx` awaits, in order: runtime config, public client config,
`getSSRAuthState` (`/auth/me`), the queue summary when the cookie is present and terms are
accepted, then every category. A client navigation does not render the root layout again, so
the Browse → podcast and Subscribed → podcast times are the page's own calls. A full document
load pays the layout as well. `/about` (234 ms vs 90 ms) is about one `/auth/me`. A podcast
document (about 1.3–1.7 s vs about 210 ms) matches the page path.

`apps/web/src/proxy.ts` calls `/auth/check-session` only when the cookie is present, the request
is not a prefetch, and renewal is due (`apps/web/src/lib/auth/webSessionRenewal.ts`). It is not
on every click.

### Web: list pages wait because the session chooses the list

`getMediaListSsr` in `apps/web/src/app/_media-lists/mediaListSsr.ts` awaits `getSSRAuthService`
before Browse, Subscribed, and the other chip lists fetch. `loadPodcastsListProps` uses that
answer to pick `subscribed` versus `global`, and it requests the channel list on the server
when the scope is browse or the session can load private data. The client skips its first
fetch (`useSkipInitialEffect` in `PodcastsPageContext`). Playlists, profiles, queues, history,
notifications, person, profile, my-profile, and the takedown notice call the session helper too.

### Web: signed-in client work runs after paint

These run in the browser after the server render, and only when an account is present:

- `ChannelSeenPageView` POSTs the seen mark from an effect and renders nothing.
- `PodcastPageContext` refetches on later filter changes. The effect skips the first run, so
  the server payload is what paints.
- `useChannelUnseenBadges` fills dots on the Subscribed list after the rows are up.

### API: `/auth/me` does more work than the channel read

`getLoggedInAccount` loads `accountFullRelations` (followed channels and profile, plus
credentials, follows, membership, notification channels and persons, settings, and terms) in
one `find`, then looks up the MetaBoost sender. Mobile reads this same response.

`AccountService.get` (`packages/orm/src/services/account/account.ts`) is what that load calls.
It finds the account with those relations, runs `ensureAccountSettings`, then finds the account
again with the same relations. For an account that already has its settings rows,
`ensureAccountSettings` still reads the notification row on the read-write pool and calls
`seedDefaultsForAccount`, which reads preference rows twice. `verifyTokenAndMembership` reaches
this through `getAccountMatchingJwtIdentity` → `AccountService.get`, in parallel with the
session-row check, and renews only when renewal is due. `/auth/me` then calls `AccountService.get`
a second time in the controller. Several of the relations are to-many lists, so one joined load
returns a row per combination of those lists. That cost grows with follows. Plan 20 and plan 21
are this path. The response shape stays the same.

### Mobile: a public read can wait on a refresh

`runWithMobileAuthRefresh` awaits `ensureFreshAccessToken` before it sends
(`apps/mobile/src/auth/authRequestWithRefresh.ts`). A token that is missing, unreadable, or
inside the skew window waits for `/auth/mobile/refresh`. A signed-out session has nothing to
refresh.

`PodcastDetailScreen` `loadChannel` awaits the on-device soundbite probe, then
`requestWithMobileAuthRefresh` for the channel. `loadChannel` depends on `authContext`, and
`authContext` depends on `accessToken`, so a refresh runs `loadChannel` again.

`PodcastEpisodesSection` sets `isInitialLoading` and clears it only after the directory sync
and the live-item request finish. It reads stored episodes during that wait and publishes them
afterward, so the spinner stays up while stored rows already exist.

`browseFeedData.ts` sends Browse directory calls through `requestWithMobileAuthRefresh`.

## Theories

1. **The signed-in podcast page waits on four login calls before its content.** Two runs of
   `getSSRAuthService` are check-session, `/auth/me`, check-session, `/auth/me`. At the browser
   medians that is on the order of half a second (2 × 84 ms + 2 × ~175 ms), and the signed-out
   page pays none of it. The content calls then run one after another. The signed-out
   navigation's whole RSC is 150–220 ms, which is the content chain without the session. Putting
   the session in front of that chain, twice, is the gap the click-through measured. The same
   pair sits in front of album, artist, and every other `get*ForSeoPage` fetcher.

2. **`/auth/me` is a wide, repeated account load, so those four calls are not four cheap status
   checks.** Each `/auth/me` runs `AccountService.get` twice, and each `get` loads the full
   relation tree twice around a settings repair that still hits the database when nothing is
   missing. The joined to-many lists grow with the account. The 137–212 ms browser median is one
   `/auth/me` from the browser. The page issues two of them, back to back, after two
   check-session calls, and a full document load adds the layout's own `/auth/me`. This is why
   a podcast document stays near 1.3–1.7 s after the half-second of median round trips is
   counted, and why an account with many follows would be slower still. Issue
   [#386](https://github.com/podverse/podverse/issues/386) is that follows case. This set makes
   `/auth/me` cheaper for every account and does not take #386 on.

3. **The layout's queue summary and category list are real, and they are not the click.** They
   run only on a full load, in series, after `/auth/me`. Client navigation reuses the layout.
   The cookie-stripped `/about` and `/browse` gaps are this smaller cost. The podcast gaps match
   the page.

4. **Renewal in the proxy is occasional.** It runs when the cookie is due, and it skips
   prefetches. It does not explain a slow click on every podcast.

5. **The Subscribed list is requested on the server, after the session.** `SubscribedPage`
   awaits `getMediaListSsr()`, then `loadPodcastsListProps`, which calls `reqChannelGetMany`
   when the session can load private data and passes `ssrChannels` through. The client's first
   fetch is skipped. The alpha note (no `/podcast/` links in the first HTML, rows about 2 s
   later) fits that wait: the shell can arrive before the awaited list is in the response.
   Whether anything further keeps rows off the finished render is R29 and R30, plans 40–49.
   This report does not read those plan files. Plan 10 already turns the list's two session
   calls into one shared `/auth/me`. List pages keep awaiting the session, because the session
   chooses `subscribed` versus `global`.

6. **Signed-in browser effects are not the navigation.** Seen marks, the podcast page's later
   refetch, and unseen dots run after paint.

7. **On mobile the overlapping pattern is the refresh gate, not `/auth/me` on the page.** A
   signed-in read that is the same for every viewer still waits on `ensureFreshAccessToken`
   when the access token is due. The podcast screen also reloads the channel when the token
   changes, and it holds the episode spinner until the network sync finishes even when stored
   rows exist. Browse directory calls use the same refresh wrapper.

## Proposed solutions

Faster is the only visible change. Subscribe state, seen marks, queue markers, the notification
bell, the terms gate, session-ended handling, and membership gates stay as they are.

| Plan | Solution |
| --- | --- |
| 10 | One React `cache()`-wrapped `/auth/me` per request, shared by the layout and the page. `getSSRAuthService` stops calling `/auth/check-session`. A new `getSSRApiRequestServiceFromCookie()` sends the token and makes no session call. A non-401 failure is signed out, matching the layout. My Profile and the profile page reuse that one answer. |
| 11 | Content fetchers (SEO fetchers, merge redirect, person, takedown notice, embeds) use the cookie helper. They stop waiting on the session. |
| 12 | Podcast, album, and artist pages use the cookie helper. After the channel loads, the independent content calls run in one `Promise.all`. The channel stays first because its `id_text` keys the saved sort and it decides redirects. No `loading.tsx`. |
| 13 | The root layout starts config, `/auth/me`, the queue summary, and categories together. The queue summary stays server-rendered and stays omitted while the terms screen is up. Categories are not given a revalidate window: once they are off the signed-in critical path, a window would delay category edits on every web pod. |
| 20 | `AccountService.get` skips the settings repair and the second load when the rows it already has are complete. A missing row still repairs and reloads as today. This speeds every authenticated route, not only `/auth/me`. |
| 21 | `/auth/me` loads relations with TypeORM's per-relation strategy, so row count is the sum of the list sizes. The sender lookup runs beside the account load. The response shape and status codes stay the same. List order was never guaranteed. |
| 30 | Mobile reads that are the same for every viewer use `requestWithoutMobileAuth`. Browse playlists, users, clips, livestreams, playlist tag search, and categories move to it. The Browse category list stops reloading on every token refresh. Channel, item, and people lists that hide the viewer's excluded channels, and archived feeds that answer with that viewer's follow link, keep `requestWithMobileAuthRefresh`. |
| 31 | The podcast screen's channel, podroll, remote items, clips, and live items go out with no bearer. The channel request starts beside the stored-soundbite check. A token refresh no longer reloads the channel. |
| 32 | Album and artist screens follow plan 31. Album tracks and live items load together. |
| 33 | Stored podcast episodes paint immediately. The synced list replaces them only when it differs. Live items arrive with that synced list, so the list shifts once. The early paint waits for the on-device seen timestamp, a few milliseconds, so unseen dots do not pop in a frame later. |
| 34 | An access token that is already due refreshes when the app returns from the background, so the next public-or-private read is less likely to wait on the tap. |
| 35 | Episode and track detail, and the episode tabs, use the no-bearer read. A clip can be the owner's private clip, so clip detail keeps the token wait. |
| 40–49 | R29 and R30: server-render Subscribed rows when they are not on the first render, and the answer to the 2 s appearance. This report cites the rows and the block only. |
| 50 | Update the web skill pages that still say `await getSSRAuthService()` before a content fetch, and add a scoped rule so a new server page follows the same session and parallel-fetch pattern. |

## Localhost

The cause is visible in the code and lines up with the alpha numbers, so a local run is not
required to find it. It is the place to confirm the change before alpha, because alpha changes
only on deploy.

**Dev** tab, from the repo root, with local env and Docker already up
([QUICKSTART](/docs/QUICKSTART.md)):

```bash
npm run dev:main:all
```

Web is http://localhost:3002. The API is http://localhost:3000. Open `/browse`, sign in with a
local seed account, and repeat the click-through signed out (a private window is enough). Paste
the `__navMeasure` snippet from `00-REQUEST.md` § Orientation into the console on the list page.
Call it with a podcast href and the list path you will return to (`/browse`, `/`, or
`/subscribed`). Compare signed-in and signed-out elapsed and `rsc` the way the alpha table does.

After deploy, time `/auth/me` in the browser on alpha with the snippet in plan 21 § Measurement.
The baseline is a median of 137–212 ms, against about 41 ms for a 401 with no cookie.

## Guidance

`.cursor/skills/web/01-component-patterns.md`, `02-api-data-fetching.md`, and
`09-performance-optimization.md` still tell a new server page to `await getSSRAuthService()`
before it fetches. Those are ordinary files in this repo. A search of `.cursor` for
`getSSRAuthService` hits only those three. Plan 50 rewrites them and adds
`web-ssr-session-and-parallel-fetch`, indexed from `rule-index.mdc`.

The pattern those files will describe:

- Content fetches use `getSSRApiRequestServiceFromCookie`.
- `getSSRAuthState` or `getSSRAuthService` only when the page branches on the session. Either
  one is at most one `/auth/me` per request.
- Load the page's entity first, then run the independent calls in one `Promise.all`.
- Do not add `loading.tsx`.

On mobile, a read that is the same for every viewer uses `requestWithoutMobileAuth`. A read
that depends on the signed-in user keeps `requestWithMobileAuthRefresh`. A loader for
viewer-independent content does not depend on `accessToken`. Plan 30 writes that into
`.cursor/rules/mobile-auth-refresh-terminates.mdc`. Plan 50 does not edit that rule.

## Outside this set

`apps/web/src/i18n/request.ts` keeps the layout's account in a module-level variable
(`setSSRAccountForLocale`). That variable is shared by every request on a web server process, so
a server `getTranslations` call can use another visitor's account locale. It is not a navigation
wait, and no plan here changes it. It deserves its own issue.
