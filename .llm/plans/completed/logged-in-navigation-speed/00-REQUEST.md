# Logged-in navigation speed — request

## Request

First message (investigation request):

> i want you to visit our alpha website for podverse at
>
> https://alpha.podcastdj.com/browse
>
> and login
>
> mitch@podverse.fm
> [test account password, kept out of the repo]
>
> this is for internal testing so we do not mind sharing that with you
>
> and then i want you to click around some of the podcasts on the Browse and Subscribed screen
>
> i also want you to do these tests for non-logged in users
>
> from what i can tell, the navigation to these pages takes longer when I'm logged in. It seems to be quite snappy and fast when I am not logged in, but seems to be quite a bit slower when I am logged in. So there must be some heavier or synchronous blocking operations happening for logged in users. And we want to improve this user experience. Furthermore, we want to improve it for web and mobile if there is overlapping patterns that are leading to these problems. But can you think of any graceful and efficient ways to handle what problem we're looking at? Is there something blocking the logged in users that can be reasonably worked around? I want you to investigate.
>
> I want you to create a report document that outlines some of the timing differences between logged in and not logged in. And then I want you to outline the theories as to what is causing the slowdown. And I also want you to outline the proposed solutions for it. If you think running it in localhost will be important for testing, then provide guidance on doing that. But I'm hoping you will be able to identify the slowdown reliably just by looking at how logged in versus non logged in is handled differently for navigating subscribed and browse podcast pages when you click into the podcast detail view.

Second message (this plan):

> This is a very important work for user experience purposes, and we need to get it right and be efficient with it without user experience problems being introduced or degradations. So, I want you to create a plan that thoroughly goes through the fixes that can improve this and also consider how the code is structured to make sure the changes you make are consistent and repeatable.
>
> And if there's any ABC memory guidance that should be updated in this process, we want to address that as well.
>
> You should only use the minimum model that is required to reliably do this work, but it is very important work, so we can use Claude models. If it is really important and needed.

## Operator answers

- **Grouping:** one plan set covering web, API (`/auth/me`), and mobile, one PR.
- **Loading skeletons:** no. Keep the current route navigation spinner and wait. Skeletons are hard to get right for now. Do not add `loading.tsx` files in this set.
- **Queue summary in the root layout:** keep it server-rendered, run it in parallel with the other layout calls. No visible change.
- **Mobile podcast screen episodes:** show episodes already stored on the device right away, then update when the network sync finishes (the list may shift slightly). No spinner while stored rows exist.
- **No degradations:** every login-dependent piece of UI (subscribe state, seen marks, queue markers, notification bell, terms gate, session-ended handling, membership gates) must behave exactly as before. Faster is the only visible change.

### Review of the first planning pass

Decisions D1–D11 are listed in `00-SUMMARY.md` § Decisions to review.

- **D1–D9 keep** as planned (plans 10, 13, 30–35).
- **D10 keep:** "no album tracks stored-first plan".
- **D11 reverse** (plan 40): "while the full subscribed list is not ready and a podcast filter term is non-empty, narrow the rows already on screen (server page or provisional merge with stored Add by RSS feeds) by that term right away, with the results count and the no-matches message blank and no spinner; when useFullSubscribedChannels is ready, switch to the complete filtered result with the counts used today." "Revise plan 40 for D11 only."
- **#536 stays out of scope.**

## Glossary

- **abcmemory**: committed agent guidance (`.cursor/rules`, `.cursor/skills`, `.cursor/prompts`, …). See **abcmemory-vocabulary**.
- **Subscribed**: web `/subscribed` (and `/` when logged in); on mobile it is the Home tab.
- **RSC request**: the server render payload Next.js fetches on in-app navigation (`?_rsc=`).

## Issue

[#534](https://github.com/podverse/podverse/issues/534) — Web and mobile: logged-in navigation into podcast pages is as fast as logged out. Related, not covered: [#386](https://github.com/podverse/podverse/issues/386) (accounts with very many subscriptions).

## Orientation

Investigation done on alpha, Dec 3 2026. The planning run should write the requested report from this (see the first message) as a file in this set, and re-check the code claims below before planning on them.

### Measurements (alpha, same six podcasts, a few runs each)

- Browse to podcast, logged out: 185–303 ms (RSC 150–220 ms).
- Browse to podcast, logged in: 1,408–1,870 ms (RSC 1,326–1,786 ms; first byte about 60 ms).
- Subscribed to podcast, logged in: 1,131–1,931 ms.
- Full page render, same tab, cookie sent vs stripped (medians): `/about` 234 vs 90 ms; `/browse` 382 vs 98 ms; `/podcast/nkmnJm9JXk` 1,268 vs 208 ms; `/podcast/R1OZOxgxs8` 1,744 vs 218 ms.
- API from the browser (medians): `/auth/me` 137–212 ms (about 41 ms as a 401 without the cookie); `/auth/check-session` 84 ms; `/queue/resources/all-by-account-abridged` 127 ms; `/channel/:id` 83–91 ms with or without the cookie.
- No browser-side API call blocks the navigation; the time is all in the server render.
- `/subscribed` HTML had no `/podcast/` rows when logged in; rows appeared about 2 s after load. Unconfirmed why.

Timing snippet used (paste in the browser console on a list page; `__navMeasure(href, '/browse')` clicks the link, waits for the podcast `h1`, returns elapsed and RSC durations, then goes back):

```js
window.__navMeasure = async (href, backPath) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const a = [...document.querySelectorAll('a')].find((x) => x.getAttribute('href') === href);
  if (!a) return { href, error: 'no link' };
  const t0 = performance.now();
  a.click();
  while (performance.now() - t0 < 30000) {
    const h1 = document.querySelector('h1');
    if (location.pathname === href && h1 && !/^(Browse|Home|Subscribed)$/i.test(h1.textContent.trim())) break;
    await sleep(10);
  }
  const elapsed = Math.round(performance.now() - t0);
  const rsc = performance.getEntriesByType('resource')
    .filter((e) => e.startTime >= t0 - 5 && /_rsc=/.test(e.name))
    .map((e) => Math.round(e.duration));
  history.back();
  const t1 = performance.now();
  while (performance.now() - t1 < 30000) {
    if (location.pathname === backPath) break;
    await sleep(20);
  }
  await sleep(800);
  return { href, elapsed, rsc };
};
```

### Code starting points (checked)

- `apps/web/src/utils/auth/ssrAuth.ts` — `getSSRAuthState` (`/auth/me`) and `getSSRAuthService` (`/auth/check-session` then `/auth/me`); neither is wrapped in React `cache()`.
- `apps/web/src/app/podcast/[channel_id]/page.tsx` — calls `getSSRAuthService()` directly (about line 119), then `getChannelForSeoPage`, then awaits soundbites, live items, the episode list, podroll, and remote items one at a time (about lines 139–191).
- `apps/web/src/lib/seo/fetchers.ts` — its own `cache()`-wrapped `getSsrApiRequestService` runs `getSSRAuthService` again, so the podcast page makes four sequential login calls.
- `apps/web/src/app/layout.tsx` — `/auth/me`, then the queue summary, then categories, in sequence (about lines 76–111).
- `apps/web/src/app/_media-lists/mediaListSsr.ts` — Browse and Subscribed list pages run `getSSRAuthService` first. Album, artist, person, profile, playlists, queues, history, notifications, membership, my-profile pages and `permanentRedirectIfMerged` call it too.
- `apps/web/src/utils/redirect/permanentRedirectIfMerged.ts` — returns early when `apps/web/src/proxy.ts` set the merge-checked header (normal path).
- `apps/web/src/proxy.ts` — session renewal against `/auth/check-session` only when renewal is due; skips prefetches.
- `apps/api/src/controllers/account/account.ts` — `getLoggedInAccount` (`/auth/me`) loads `accountFullRelations` (about 15 relations) in one query, then a metaboost sender lookup. Mobile reads this response too.
- `apps/api/src/lib/auth/index.ts` — `verifyTokenAndMembership`: account and session lookups in parallel, then renewal when due.
- Channel, item, item-soundbite, and live-item API routes use no auth middleware.
- Client side, logged in only and not blocking: `ChannelSeenPageView` POST; `PodcastPageContext` effect depends on `loggedInAccount`; `useChannelUnseenBadges` on the Subscribed list.
- Mobile: `apps/mobile/src/auth/authRequestWithRefresh.ts` (`ensureFreshAccessToken` before bearer calls, about lines 441–452); `PodcastDetailScreen.tsx` (`loadChannel` depends on `accessToken`; soundbite SQLite probe before the channel GET, about lines 239–273); `PodcastEpisodesSection.tsx` (`isInitialLoading` until network sync finishes, about lines 202–307); `BrowseScreen.tsx` / `browseFeedData.ts` use the refresh wrapper for public directory calls.

### Proposed directions from the investigation (planners decide)

1. Public pages fetch content without awaiting the session check.
2. One cached `/auth/me` per request, shared by layout and page, replacing `check-session` + `me` (a 401 means logged out; keep `sessionEndedNotice` and terms handling).
3. Parallel content fetches on the podcast page (and the album and artist siblings if they share the shape).
4. Parallel layout calls; categories may be cached with a revalidate window.
5. Cheaper `/auth/me` with the same response shape (separate queries instead of one wide join, measured on real accounts).
6. Server-render Subscribed rows when logged in, if they are not today.
7. Mobile: public calls without waiting on token refresh, no channel reload on token refresh, stored episodes first.
8. Guidance: a rule or skill so new web pages follow the same session-check and parallel-fetch pattern, and any existing abcmemory that describes the old pattern is updated.
