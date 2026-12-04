## Web pages check the session once per request

- Surfaces: web
- Change: the server render asks the API for the signed-in account (`/auth/me`) at most once per
  request, shared by the root layout and the page, and no longer calls `/auth/check-session`
  first. My Profile and profile pages reuse that one answer instead of asking again.
- Who notices: signed-in listeners; pages that check the session (Browse, Subscribed, playlists,
  profiles, queues, history, notifications, My Profile) answer sooner. Nothing on screen changes.
- Operator steps: none

## Web full page loads start their account, queue, and category calls together

- Surfaces: web
- Change: the root layout requests the site config, the signed-in account, the queue summary, and
  the category list at the same time instead of one after another. The queue summary is still
  rendered on the server and still dropped while the terms screen is up.
- Who notices: signed-in listeners on a first load or reload; nothing on screen changes.
- Operator steps: none

## Authenticated API requests skip the account settings repair when nothing is missing

- Surfaces: api, workers, parser (every caller of `AccountService.get`)
- Change: loading an account checks the rows it already loaded, plus one parallel check of
  notification preference categories, before repairing missing settings rows. An account with
  every row in place now costs one account query instead of five sequential queries. A missing
  settings row, missing default notification types, or a missing preference category is still
  repaired on that read, exactly as before.
- Who notices: logged-in users on web and mobile; every authenticated call answers sooner,
  `/auth/me` most of all
- Operator steps: none

## `/auth/me` answers faster for accounts with many follows

- Surfaces: api
- Change: `GET /auth/me` loads the account's follows, notification settings, and other lists with
  one query per list instead of one join across all of them, and looks up the MetaBoost sender id
  at the same time. The response is unchanged. The old join returned one row per combination of
  list entries, so its cost grew with every follow.
- Who notices: logged-in web visitors (every server-rendered page checks the session through
  `/auth/me`) and mobile users when the app refreshes the account
- Operator steps: none

## Mobile Browse no longer waits on a token refresh for public lists

- Surfaces: mobile
- Change: Browse playlists, users, clips, livestreams, playlist tag search, and the category list
  are sent without a bearer, so they never wait for an access-token refresh. Podcasts, albums,
  artists, episodes, tracks, and people still wait, because the server hides the viewer's excluded
  channels in them. The category list no longer reloads when the access token refreshes.
- Who notices: signed-in listeners who open Browse after the app sat open or in the background for
  more than about 15 minutes
- Operator steps: none

## Web detail pages load their content without waiting on the session

- Surfaces: web
- Change: detail pages (episode, track, clip, chapter, official clip, livestream, playlist, profile,
  Podcast Index feed, person, takedown notice), embeds, and the merged-id redirect fetch their
  content straight away. They still send the visitor's token, so private playlists and clips
  answer the same, but they no longer wait for a sign-in check first.
- Who notices: signed-in listeners opening detail pages; they load as fast as signed out.
- Operator steps: none

## Podcast, album, and artist pages open as fast signed in as signed out

- Surfaces: web
- Change: the podcast, album, and artist pages no longer wait for a sign-in check before loading,
  and they request their soundbites, live items, episode or track list, podroll, and remote items
  at the same time instead of one after another.
- Who notices: everyone opening a podcast, album, or artist page; signed-in listeners most, whose
  podcast page took well over a second on alpha and should now take about the signed-out time.
- Operator steps: none

## Mobile podcast screen loads without waiting on a token refresh

- Surfaces: mobile
- Change: Opening a podcast sends the channel, podroll, remote items, official clips, clips, and
  live items without a bearer, so they never wait on an access-token refresh, and a refresh no
  longer loads the channel a second time. The channel request also starts alongside the local
  official-clips check instead of after it. Podcast settings reads the channel the same way. The
  episode list sync and every write still use the signed-in session.
- Who notices: signed-in listeners opening a podcast after the app sat open or in the background
  for more than about 15 minutes
- Operator steps: none

## Mobile album and artist screens load without waiting on a token refresh

- Surfaces: mobile
- Change: Album and artist screens send the channel, podroll, live items, and the artist's albums
  and tracks without a bearer, so they never wait on an access-token refresh. A refresh no longer
  reloads the album, artist, tracks, or podroll (the album Tracks tab no longer flashes its spinner
  when the token refreshes). The album's track list and live items now load in parallel. The
  season track list and every write still use the signed-in session.
- Who notices: signed-in listeners opening albums or artists after the app sat open or in the
  background for more than about 15 minutes
- Operator steps: none

## Mobile refreshes a due sign-in token as soon as the app resumes

- Surfaces: mobile
- Change: When a signed-in app comes back from the background with an access token that has
  expired or is about to, the refresh starts right away instead of on the first tap, so the first
  screen the listener opens usually has a fresh token ready. No extra refreshes: a token that is
  still valid sends nothing, and Offline Mode and signed-out sessions send nothing.
- Who notices: signed-in listeners returning to the app after more than about 15 minutes
- Operator steps: none

## Mobile episode and track screens load without waiting on a token refresh

- Surfaces: mobile
- Change: Episode and track screens fetch the item, its channel, chapters, official clips, clips,
  and transcript without a bearer, so they never wait on an access-token refresh. A refresh while
  an episode tab is loading no longer fetches that tab twice.
- Who notices: signed-in listeners opening an episode or track after the app sat open or in the
  background for more than about 15 minutes, most of all from Browse
- Operator steps: none

## Subscribed lists paint server rows immediately

- Surfaces: web
- Change: Subscribed Podcasts, Artists, and Albums include the server page in the first HTML.
  Stored Add by RSS feeds mix in when the browser read returns. The full subscription walk and
  the Add by RSS refresh finish in the background and the list re-sorts, with no spinner over
  rows already painted. The spinner stays only while an empty server page is still waiting on
  that read, so a library of only Add by RSS feeds does not flash empty. Episodes, Tracks, and
  Livestreams also keep their server rows on screen during that read. On Podcasts, a non-empty
  filter term narrows those painted rows immediately. The results count and the no-matches
  message stay blank, and the term does not add a spinner. When the full subscribed list is
  ready, Podcasts switches to the complete filtered result and shows the same count as before.
- Who notices: signed-in people opening Subscribed, especially when they also follow Add by RSS
  feeds or type in the Podcasts filter
- Operator steps: none

## Mobile podcast episodes show stored rows right away

- Surfaces: mobile
- Change: A podcast whose episodes are already on the device shows them immediately instead of a
  spinner while the episode sync runs. When the sync finishes the list updates in place (live
  items, if any, appear at the top then), and it is left alone when nothing changed. A sort change
  or pull-to-refresh during a slow sync no longer gets overwritten by the older load. First visits
  with nothing stored still show the spinner.
- Who notices: anyone reopening a podcast they have opened before or follow, most of all on a slow
  connection or right after the app resumes
- Operator steps: none
