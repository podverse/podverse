## Yellow speech-bubble boost icon

- Surfaces: web, mobile
- Change: Page-header boost controls keep the speech bubble with a dollar sign in the theme
  highlight yellow at rest, on hover, and on focus. Mobile boost controls use that same solid
  glyph in the same highlight yellow. The subscribed channel bell stays yellow at rest with that
  accent.
- Who notices: listeners sending a boost from a web page header or a phone title bar, and
  listeners who turn channel notifications on
- Operator steps: none

## iOS notification image extension signs on EAS builds

- Surfaces: mobile
- Change: EAS iOS builds declare the `ImageNotification` service extension
  (`com.podverse.app.next.ImageNotification`) so the build creates a provisioning profile for
  that target and assigns the Apple team from the account credentials. The extension has no
  entitlements. It only downloads the push image.
- Who notices: operators running an iOS EAS store build
- Operator steps: On the next iOS EAS build, log in to Apple when asked so EAS can create the
  extension provisioning profile. Reuse the existing distribution certificate.

## Switch Device stays paused when the other device is paused

- Surfaces: web, mobile
- Change: Switch Device, including Take Over Here, starts playback only when the sending device's status is playing. A paused or still-loading transfer loads the same item at the transferred position, or at the live point for a livestream, and stays paused. Play Item, a remote Play command, and the queue Switch Episode prompt still start playback.
- Who notices: someone switching playback to another signed-in web tab or phone
- Operator steps: none

## Mobile detail screens stay visible during a background token refresh

- Surfaces: mobile
- Change: Episode, track, and clip detail, Add by RSS item detail, and a podcast's episode, clip, official-clip, and remote-item lists keep the content already on screen when the access token refreshes. The first open of an entity that has nothing painted still shows the loading spinner. Opening a different episode, track, clip, or feed loads that entity. Sort, range, offline mode, and pull-to-refresh still reload those lists.
- Who notices: someone reading an item or a podcast list while the app refreshes its session in the background
- Operator steps: none

## Episode progress stays visible after playback stops

- Surfaces: web, mobile
- Change: Podcast and video episode rows, queue, history, playlists, Add by RSS episodes, and episode detail pages keep the thin progress bar beside Play when saved listening position is greater than zero. Reaching the end hides the bar and shows the played check. Playing the episode again shows the bar, and a replay that is paused partway keeps the check beside the new bar. Clips, chapters, official clips, music tracks, and livestreams are unchanged.
- Who notices: signed-in listeners scanning episode lists and episode pages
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

## Local directory filter uses Meilisearch

- Surfaces: api, workers, ops (local docker and local env)
- Change: `make local_infra_up` starts `podverse_local_directory_filter`. `make local_env_setup` writes `DIRECTORY_FILTER_ENGINE=meilisearch`, the local URL, and the generated master key into API and workers env unless the home directory-filter override sets the engine empty or `off`. Infra compose env uses `http://podverse_local_directory_filter:7700`. Host app env uses `http://127.0.0.1:7700`. Alpha and Kubernetes stay unwired. Indexes stay empty until `directoryFilterReconcile`.
- Who notices: local developers on the next `local_env_setup` and `local_infra_up`
- Operator steps: `make local_env_prepare`, `make local_env_link`, `make local_env_setup`, and `make local_infra_up`. After workers are built, `npm run directory_filter_reconcile -w apps/workers` once. To keep the column match, set `DIRECTORY_FILTER_ENGINE` empty in the home override and run `local_env_setup` again.
