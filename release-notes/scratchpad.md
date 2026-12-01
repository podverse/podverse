## Value time-split remote item guids

- Surfaces: parser, orm
- Change: A value time-split that points at another episode stores that episode's guid up to 2083
  characters, the same limit as the episode record. A later parse replaces a shorter guid already
  stored on that split, so lookup can match the episode.
- Who notices: a feed whose value time-split names an episode with a long guid; after the next
  parse, that pointer can resolve to the episode
- Operator steps: none

## Cron jobs wait for the schema migration

- Surfaces: k8s
- Change: Scheduled CronJobs in the cron chart wait for Postgres and for the app migration (workers
  image) or the management migration (management-api session purge) before the task starts. The
  Job's existing deadline ends the wait. Migrations stay manual.
- Who notices: operators during a deploy. A cron run that starts after the new image syncs and
  before the migrate Job no longer fails on a missing column.
- Operator steps: none beyond the existing manual ops-db-migrate-app and ops-db-migrate-management
  Jobs

## Push notifications use a shrunk JPEG

- Surfaces: workers, parser, notifications, web
- Change: New-episode pushes attach a shrunk JPEG, PNG, or GIF, preferring the episode image and
  then the show image. An origin image URL is no longer sent. Web and UnifiedPush use that same
  image as the notification icon, and the app icon when no shrunk image exists. Image shrink no
  longer fails when the origin answers 304, and a missing shrunk row is downloaded again instead of
  being treated as unchanged.
- Who notices: people who get episode notifications on the website and on Android once the workers
  image is deployed, and on iOS after a new app build is installed. The iOS build includes a
  notification extension that downloads the image URL.
- Operator steps: deploy the workers image. The next image-shrink hint or backfill run creates the
  missing shrunk rows. Install a new iOS build so the notification extension is on the device.
  Automatic signing registers `com.podverse.app.next.ImageNotification`. A notification that already
  went out does not update.

## First Subscribe skips the push dialog when this device already allows notifications

- Surfaces: web, mobile
- Change: The first Subscribe on a podcast, artist, or album no longer asks "Enable Push
  Notifications?" when this device already allows notifications. Web treats a granted browser
  permission, or push already enabled on this browser including Unified Push, as allowed. Mobile
  treats granted system permission, or Unified Push registered on the phone, as allowed. The
  subscribe continues, and that answer is remembered on the device. Category push toggles and the
  per-show inbox switch are left as they are. When the browser has already allowed notifications
  but has no push subscription, the website registers that subscription without another browser
  prompt, and does not do that when the account uses Unified Push.
- Who notices: someone who already allowed notifications and then subscribes to a show
- Operator steps: none

## Temporary debug trace on the error log

- Surfaces: mobile
- Change: More › Advanced › Error Log has a Debug Trace switch. Turning it on records sync
  job boundaries, settled API calls (method, path, status, duration), and playback transport
  changes for 5 minutes, then stops. Lines stay until clear, a new recording, sign-out, or a
  custom API address change. The trace is capped at 1000 lines and 512 KB. Query strings and
  URL userinfo are removed before anything is stored. Sharing the trace asks first and says it
  can include feed and media addresses from this phone.
- Who notices: someone who turns the trace on from the error log
- Operator steps: none

## A shared page link appears once

- Surfaces: mobile
- Change: Sharing a public page sends that page's URL once. That covers podcast, episode, album,
  artist, track, playlist, profile, clip, Home, Browse, and the full player. On iOS the share sheet
  gets the URL alone, so Messages no longer shows the same link twice. On Android the URL stays in
  the message text, which is the only field Android sends. Web's copy dialog and file shares are
  unchanged.
- Who notices: someone who shares a page from the app into Messages or another app
- Operator steps: none

## Full player switch-device button uses the website computer icon

- Surfaces: mobile
- Change: The full-player button that opens the device sheet uses the Font Awesome computer glyph
  (a desktop monitor beside a phone), the same icon as the website switch-device button. Size,
  color, label, and the pending spinner stay as they are. The remote status line next to "Playing
  on {device}" still uses the swap-arrows mark.
- Who notices: someone who has two devices connected and opens the full player
- Operator steps: none

## Error log share warning

- Surfaces: mobile
- Change: Share All, Copy Details, and Email Details on the error log ask for confirmation first.
  The warning says the report can include private feed URLs, including an address with an access
  token, and other details from the device. Confirm is OK, Share, OK, Copy, or OK, Email. Cancel
  does not send the report. Do not show this warning again is saved on the device only when they
  confirm with it checked, and then all three actions skip the warning. Sign-out does not clear it.
- Who notices: anyone who shares, copies, or emails an error report
- Operator steps: none

## Wide screens can hide the side nav

- Surfaces: web
- Change: At 768px and wider, a button centered on the seam between the side nav and the page
  hides that column and shows it again. While hidden, the page uses the full width and the
  wordmark stays in the top bar. The choice is saved in the local-settings cookie and stays
  after reload. Narrow screens keep the existing menu button.
- Who notices: someone using the website on a tablet or desktop who wants more room for the page
- Operator steps: none

## Subscribed lists drop the previous show image

- Surfaces: api, web, mobile, workers
- Change: Replacing a channel or episode image drops resized thumbs of the previous URL, so
  subscribed lists stop showing the prior picture after the feed image URL changes. A workers
  command deletes leftover resized rows already stored and does not delete CDN objects.
- Who notices: listeners of shows that swap channel art every episode
- Operator steps: after the workers image is on alpha, run imageShrinkPruneStaleResized once
  (suspended CronJob worker-image-shrink-prune-stale-resized)

## Player artwork falls back to the show image

- Surfaces: mobile
- Change: The mini player and the full player try the episode image, then the show image, then
  the placeholder. A failed load tries the next image. Changing the playing episode starts over,
  including when two episodes share one show image. A chapter image still leads when the chapter
  has one and the target is not a clip or official clip. The lock screen and the in-app summary
  start from that same first episode-or-show image. Protected Add by RSS artwork on the player
  sends the same request headers the episode list already sends.
- Who notices: someone playing an episode whose own image is missing or fails to load, when the
  show image is available
- Operator steps: none

## Playback replay skips a missing episode

- Surfaces: api, orm
- Change: Replaying a batch of listening history skips an episode, clip, or soundbite that is
  not in this server's database and saves the rest of the batch. The request succeeds, so the
  phone drops the batch instead of retrying it. Add by RSS events in the same batch still apply.
- Who notices: a phone whose listening history names an episode this server does not have. That
  history stops failing and the other plays in the batch land.
- Operator steps: none

## Signed-out website sidebar shows Browse and Premium

- Surfaces: web
- Change: A signed-out visitor's sidebar is the brand, Search, Browse, and Premium. Premium
  opens Membership, which already shows the Free versus Premium comparison. Subscribed,
  Recommendations, and My Library stay in the sidebar after sign-in. Those pages remain
  reachable by URL and keep their signed-out login or empty messages.
- Who notices: someone browsing the website before they log in
- Operator steps: none

## Live items past their end stay off lists

- Surfaces: api, web, mobile
- Change: A livestream whose status is still live, and whose end is more than a day ago, is left
  out of channel lists, recent and top live lists, upcoming lists, and live badges on web and
  mobile, including Add by RSS. A livestream with no end stays listed. The stored status stays
  what the feed says. Opening the livestream by its direct link still works.
- Who notices: someone looking at a show whose feed left a finished stream marked live
- Operator steps: none

## Browse can hand a term to directory search

- Surfaces: web, mobile
- Change: Browse has a Search field on every chip except People. A typed term replaces the list
  with Coming Soon and sends no search request. Search Global (a button on web, a globe inside the
  field on mobile) shows for podcasts, artists, and albums, and opens Search with the term and the
  All or Music chip filled in. Search puts its chips above the field. Mobile list filters show a
  leading funnel icon.
- Who notices: people using Browse and Search on the website and in the app
- Operator steps: none

## Content lists show a hairline above the first row

- Surfaces: web
- Change: Row lists that already separate rows with the shared divider also draw that line above
  the first row, under the filter or the chips. The last row still has no line under it. Grid view
  and an empty list stay without a line. A list that skips a row with no channel no longer leaves
  a line under the last visible row. Remote-item lists that show two groups draw one line between
  the groups.
- Who notices: people using subscribed, browse, and other web lists of podcasts, episodes, albums,
  artists, tracks, livestreams, playlist items, profiles, and Add by RSS rows
- Operator steps: none

## Person appearance notifications

- Surfaces: api, workers, parser, web, mobile
- Change: An account can allow notifications for a person they follow. A new episode, track, video,
  album item, or livestream sends one alert when that person is a guest, or a regular on the show
  when Their Shows is on. Their Shows defaults on. The alert is skipped when that account already
  has the matching show notification type turned on. Several people on one item share one alert.
  One alert per account per parse. The sentence names the people and the item, and opens the item.
  Turning notifications on follows the person if needed. Turning them off keeps the follow.
  Unfollowing removes the notification row. Enable Notifications When I Subscribe creates the row
  with Their Shows on. Signed-in web person pages have a Settings chip. The mobile person screen
  has the same Allow and Their Shows switches.
- Who notices: members who follow people and turn on notifications for them
- Operator steps: apply the app database migration before the parser that sends these alerts is
  deployed

## Alpha simulated listeners

- Surfaces: workers, ops
- Change: `alphaSimUsersSeed` creates or refreshes twenty verified `example.com` accounts
  from `tools/alpha-sim-users/profiles.json`. Each one gets Taste Profile Yes, notifications
  off, and Premium through 365 days from the run. A later run refreshes the shared password
  and writes a new Premium end only when the current end is inside 60 days. It does not
  remove follows or taste. `tools/alpha-sim-users/run-day.mjs` is the daily runner a Grok
  bot executes. It signs in with a mobile token, follows the profile's shows, keeps one
  private playlist, queues the listened items, and posts a short counted listen with
  `User-Agent: PodverseAlphaSim/1.0 (bot)`. It does not download episode files, buy
  anything, or send value. At most one directory add per ISO week, and only when a profile
  names a feed. The workers image copies the profiles file so the seed job can read it.
- Who notices: Alpha operators, and Alpha popularity charts, which count these Premium
  listens. No listener-facing product change. Recommendations for the shared shows can
  appear after the 02:15 UTC recommendations job, once three of these accounts have the
  same show in Taste Profile.
- Operator steps: after the Alpha workers image includes this command, create the password
  secret, set the API terms and taste agreement versions on a one-off Job, and run
  `alphaSimUsersSeed`. Then put the runner on the Grok bot with the same password. Steps
  are in `docs/operations/alpha-sim-users.md`.

## Open website tab follows the episode another device left

- Surfaces: web, mobile
- Change: An open website tab reads the account queue again before it loads an episode into an
  empty player, when its last read is more than a few seconds old. It also reloads the queue and
  saved positions when the tab becomes visible or focused, at most once a minute, and never while
  that tab is playing. Saved positions reload when another device stops being the one playing.
  On the phone, a remote "Starting on" state that stays on the same item for 15 seconds shows the
  play button again. The caption stays. A tap sends play to that device.
- Who notices: someone who leaves a website tab open, listens on the phone, and comes back to the
  website after the phone has stopped. The website resumes the episode the phone left, at that
  position. On the phone, a start that never finishes no longer leaves the play control spinning.

## Search medium chips match Browse and Subscribed

- Surfaces: web
- Change: The All and Music chips on Search use the same chip row as Browse and Subscribed.
  Height, weight, padding, border, selected fill, the gap between chips, and the space above
  the search field match those pages. Choosing the chip that is already selected leaves the
  search as it is.
- Who notices: anyone using Search while Music is on
- Operator steps: none

## Chip rows and grids use the full main width

- Surfaces: web
- Change: Chip rows sit outside the content column on Browse, Subscribed, Search, Recommendations,
  People, detail pages, profiles, and Add by RSS. A grid uses the full width of the main area.
  Row lists, and reading or form pages, stay at the 64rem content column. In row mode the search
  field above the rows stays in that column. In grid mode that field widens with the grid.
- Who notices: anyone on a wide window, especially Browse, Subscribed, and channel or item pages

## Sidebar toggle is a left-edge tab

- Surfaces: web
- Change: On a wide screen the show/hide side nav control is a tall tab with horizontal lines,
  in the side nav's surface color. Open, it sits on the panel's right edge. Hidden, it sits flush
  with the left edge of the screen. The wordmark stays in the side nav and no longer appears in
  the top bar when that panel is hidden. Narrow screens still show the wordmark in the top bar.
- Who notices: anyone using the website on a wide window
- Operator steps: none

## Directory filter index

- Surfaces: api, workers
- Change: When the directory filter engine is on, Browse rows are copied into six Meilisearch
  indexes (channels, items, clips, playlists, accounts, people). A write that removes a row from
  the public directory deletes that document before the save returns, waiting up to 10 seconds
  for the engine task. Title and name edits are queued on the engine and are not waited on. If
  that call fails, a `scheduled_job` row retries it on the existing five-minute runner. The
  engine stays off until `DIRECTORY_FILTER_ENGINE` is set, and then an operator runs
  `directoryFilterReconcile` once to fill the indexes. The livestream time window stays in
  Postgres. A category request ignores `q`, and category ids stay off the document.
- Who notices: operators turning the engine on. Listeners see the same lists until the query
  plans use the index.
- Operator steps: after the engine trio is set and the process is up, Root tab:
  `npm run directory_filter_reconcile -w apps/workers`. A trial pass adds `-dry-run`. Leave the
  trio empty to keep the column match and skip this command.

## Directory filter on episodes, tracks, and livestreams

- Surfaces: api
- Change: `GET /item/global/recent` and `GET /item/global/top` accept `q` and match `item.title`.
  Episodes are `medium=av` and tracks are `medium=music`; a normal item list still omits rows that
  have a live item. `GET /item/category/recent` and `GET /item/category/top` ignore `q` and keep the
  category list. `GET /live-item/global/upcoming` has no category and accepts `q`, matching
  `item.title` inside the upcoming window. Global lists use the directory filter engine when it is
  on. No new index on `title`.
- Who notices: API clients of the global item lists and the upcoming livestream list. Category item
  lists, subscribed lists, and per-channel item lists stay as they are.
- Operator steps: none

## Directory filter on clips

- Surfaces: api
- Change: The public clip lists `GET /clip/public/recent`, `GET /clip/public/oldest`, and
  `GET /clip/public/top` accept `q` and match `clip.title`. Those three use the directory filter
  engine when it is on. The three `GET /clip/public/category/*` lists ignore `q` and stay the
  category list that already ships. No new index on `title`.
- Who notices: API clients of those three public clip lists. Category clip lists, subscribed clip
  lists, and per-channel or per-item clip lists stay as they are.
- Operator steps: none

## Directory filter on playlists

- Surfaces: api
- Change: `GET /playlist/public/recent` and `GET /playlist/public/top` accept `q` and match
  `playlist.title`, beside the medium and tag those routes already take. A non-empty tag stays on
  the database match. With no tag, the directory filter engine is used when it is on.
  `GET /playlist/tag` stays tag suggestion. No new index on `title`.
- Who notices: API clients of the two public playlist lists. Private playlist lists stay as they
  are.
- Operator steps: none

## Directory filter on users

- Surfaces: api
- Change: `GET /account/recent` and `GET /account/top` accept `q` and match the public display
  name. They do not match username, email, or bio. With the directory filter engine on, those two
  lists use it and then reload the public profiles in that order. Subscribed account lists are
  unchanged. No new index on the display name.
- Who notices: API clients of the global profile lists.
- Operator steps: none

## Directory filter engine process

- Surfaces: k8s, ops, local docker
- Change: An optional Meilisearch Community Edition process can run beside the other data stores. The image is `getmeili/meilisearch:v1.58.0` (not the enterprise image). Service name `podverse-directory-filter`, port 7700, ClusterIP, one replica, 10Gi volume. `make local_infra_up` and `make alpha_infra_up` do not start it. `make local_directory_filter_up` and `make alpha_directory_filter_up` do. The alpha Kubernetes Application deploys it. The master key is a secret. The committed alpha overlay leaves `DIRECTORY_FILTER_ENGINE` and `DIRECTORY_FILTER_URL` empty. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run. Local Docker and the default app env stay off.
- Who notices: operators of alpha and of local Docker
- Operator steps: generate the secret with the other alpha secrets (`create_directory_filter_secret.sh`, included in `create_all_secrets_auto_gen.sh`) before the alpha apps sync. Local start, Root tab: `make local_directory_filter_up`

## Directory filter engine switch

- Surfaces: api, workers
- Change: API and workers read `DIRECTORY_FILTER_ENGINE`, `DIRECTORY_FILTER_URL`, and `DIRECTORY_FILTER_API_KEY`. All empty, or a key left over while the engine and URL are empty, keeps the directory filter on the database column match. `meilisearch` plus a URL and key selects the swappable client. A partial engine or URL refuses startup. The committed alpha ConfigMaps leave `DIRECTORY_FILTER_ENGINE` and `DIRECTORY_FILTER_URL` empty, matching base. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run. Browse results do not change in this plan.
- Who notices: operators. Listeners see the same directory lists until later plans query the engine.
- Operator steps: none beyond the secret from the engine host. Leave the three keys empty on any machine that should keep the column match, including the committed alpha overlay. The operator edits that overlay later, after the secret exists and `directoryFilterReconcile` has run.

## Directory filter on people

- Surfaces: api
- Change: `GET /person` still takes `q`. With the directory filter engine off, the match stays the stored name key, case-insensitive, with no new index. With the engine on, the term is matched against the displayed name and the public list reloads those people in that order. A blank term still lists the directory.
- Who notices: API clients of `GET /person`. The browse field starts sending `q` for the other chips in later plans.
- Operator steps: none. Leave the engine trio empty to keep the name-key match.

## Directory filter on podcasts, artists, and albums

- Surfaces: api
- Change: `GET /channel/global/recent` and `GET /channel/global/top` accept `q` and match `channel.title`. Those lists use the directory filter engine when the engine is on, then reload the public rows in that order. `GET /channel/category/recent` and `GET /channel/category/top` ignore `q`. A category request does not match `channel.title` for a term. No new index on `title`.
- Who notices: API clients of the two global lists. Category channel lists, subscribed channel lists, and `GET /channel/search/title` stay as they are.
- Operator steps: none

## Browse directory filter on the website

- Surfaces: web
- Change: The Browse field says Filter. The placeholder names the field for the selected chip (Filter by Title or Filter by Name). Users, people, and artists say Filter by Name. A term filters that chip's directory list. The field hides while the Categories list is open and while a category is chosen. Choosing a category clears the term. Closing the list without a choice keeps the term. Search Global stays a separate control and hides with the field. The term is not kept in the page URL or the preference cookie, and a reload shows the unfiltered list.
- Who notices: people using website Browse
- Operator steps: none. Leave the directory filter engine unset to keep the one-column match.

## Mobile Browse directory filter

- Surfaces: mobile
- Change: The Browse field is a directory filter. The accessible name is Filter, and the placeholder follows the chip: Filter by Title or Filter by Name. Users, people, and artists share Filter by Name. The users request still matches account_profile.display_name. A term filters that chip's directory list. The field hides while the category list is open and stays hidden while a category is chosen. Choosing a category clears the term. Closing the list without a choice shows the field and keeps the term. Clearing the category shows an empty field. A category load does not send q. People uses this same field. The globe still opens Search with the text in the input immediately. The leading icon is the filter funnel. The term clears when the selected chip changes and when Home opens Browse on a different chip. It stays when the same chip is tapped again. It is not stored on the device.
- Who notices: people using mobile Browse
- Operator steps: none

## Directory filter search modes

- Surfaces: api, workers, web, mobile
- Change: Operators set `DIRECTORY_FILTER_ENGINE` to empty (one-column browse match), `off` (browse text search refused; field and Search Global hidden), or `meilisearch` (engine search with no title/name column fallback). `GET /config` returns `directoryFilter` as `column`, `off`, or `engine`. Engine failures answer 400 or 503. Catalog `/channel/search/title` uses the channel index when the engine is on. Clients show "The filter is unavailable. Try again." on those failures.
- Who notices: operators choosing the mode; people on Browse and catalog Search when the engine is off or unavailable
- Operator steps: leave the engine empty for the column path; set `off` to remove browse text search; set `meilisearch` with URL and key after reconcile. Alpha overlays stay empty until then.
