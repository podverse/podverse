## Dev boot stays quiet about Google auth, Next middleware, and the web sidecar

- Surfaces: api, management-api, web, management-web
- Change: Google Play and Firebase load a service-account JWT instead of a key file path, so startup no longer prints the Google Auth `keyFilename` deprecation. Firebase startup status ("enabled", "initialized") is logged with `console.info`; disabled and failures stay warnings and errors. Web and management-web request interception moved from `middleware.ts` to `proxy.ts` (same matchers and redirects). Management API logs a successful database connection at info, matching the main API. `dev:all:watch` and the other web dev scripts select `@podverse/web` and `@podverse/management-web` by package name, so stopping them no longer reports `Missing script: "dev"` for the sidecars.
- Who notices: anyone running the local dev stack; management-api logs show database connect lines at info
- Operator steps: restart `npm run dev:all:watch`

## Directory filter ranking rules match Meilisearch 1.58

- Surfaces: workers, api
- Change: Custom ranking rules are sent as `popularity:desc`. `desc(popularity)` made Meilisearch 1.58.0 reject index settings with HTTP 400, and every channel, episode, and person in that flush was logged as an error and left out of the index. A failed flush now logs once, with the note count.
- Who notices: operators seeding a local catalog with Meilisearch on, and browse text search on any deployment using that engine
- Operator steps: rebuild packages, then run the catalog seed again so the indexes receive the rows the rejected settings update dropped

## People pages show a portrait, and a person's shows load

- Surfaces: api, web, mobile
- Change: The person channels query joined `channel_person` as `cast`, which Postgres reads as CAST, so podcasts, albums, and artists on a person page came back as an error and the page looked empty. The join is now `channel_credit`. People lists on web (browse and subscribed) and mobile (browse, home follows, recommendations) show a square portrait that keeps its aspect ratio, with the shared placeholder in that same frame and no stroke. Subscribe is only on the person page. Web browse puts Recent in the chip row, with the name filter still underneath. Person detail uses the channel-style header (portrait, name, summary when present, Subscribe) and content chips, with Recent in that chip row. Web keeps notification settings as a chip for a signed-in account. Mobile keeps those switches behind the header gear. A failed list says something went wrong instead of looking empty.
- Who notices: anyone browsing people or opening a person on web or mobile
- Operator steps: restart the API so the channels query is the renamed join

## Lists keep the podcast page's space under the chips

- Surfaces: web
- Change: The space from a chip row, or from the filter above a list, to the first heading or row is one token, `--spacing-chip-content`, set to the existing `--spacing-2xl` offset. Person pages that sat against the chips now use it. Dividers stay between rows. Mobile already used one chip-row bottom gap and is unchanged.
- Who notices: anyone opening a person, artist, or other web list that was tight under the chips
- Operator steps: none

## People lists and person pages turn the page

- Surfaces: web, mobile
- Change: Web people browse, subscribed people, and each chip on a person page (podcasts, episodes, albums, tracks, artists, livestreams) use the existing page controls. The count and page size come from the person routes, which already accept `page` and `limit` and cap a page at 50. Changing the chip, the sort, or the name filter returns to page 1. The person page on mobile loads the next page when the list reaches the end. Mobile browse people and the subscribed-people refresh already read further pages.
- Who notices: anyone whose person, or the people directory, has more than one page of rows
- Operator steps: none

## Browse people shows the Browse title

- Surfaces: web
- Change: The People chip on Browse publishes the same Browse title the other Browse chips already show in the top bar, signed in or signed out. Subscribed People still shows Subscribed.
- Who notices: anyone opening Browse on the People chip
- Operator steps: none

## People lists name the shows, and channel people list every title

- Surfaces: api, web, mobile
- Change: A people-list row shows one line of the public shows that person appears on, most appearances first, from the existing per-channel counts. The line is capped at 8 titles and ellipsizes. A followed-people row saved before the field shows no line until the next refresh. Channel People (Cast and Appearances, including Add by RSS) shows one line of every title that person has held on that channel, most frequent first, including the channel credit. Item People keeps the title on that item. Channel and item people rows use the same contained portrait frame as the people list, sized so three lines sit beside it.
- Who notices: anyone browsing people, or opening People on a channel, episode, or Add by RSS feed
- Operator steps: apply app migration `0026_person_channel_title_index.sql` before the API that reads the new index is serving traffic

## Channel and item people rows stay flat on hover

- Surfaces: web
- Change: Channel People, item People, and Add by RSS People no longer paint the whole row when the pointer is over it or a link inside it is focused. A people-list row that is one link still highlights.
- Who notices: anyone opening People on a channel, episode, track, livestream, or Add by RSS feed
- Operator steps: none

## Person detail uses the episode, track, and livestream rows

- Surfaces: api, web, mobile
- Change: A person's Episodes, Tracks, and Livestreams chips use the same rows as those lists elsewhere, including artwork from the episode or track and its show, and play on web and mobile. The items response returns that item-and-channel shape and skips archived items. Albums on mobile use the album row. Podcast, album, and artist rows on web were already those rows.
- Who notices: anyone opening Episodes, Tracks, Livestreams, or Albums on a person
- Operator steps: none

## Directory filter field stops at the form width

- Surfaces: web
- Change: The “Filter by Title” and “Filter by Name” field on Browse and the matching list pages caps at the form max width (560px). A narrow window still fills the row. Search Global stays beside the field. The subscribed podcasts filter already used that width.
- Who notices: anyone filtering a directory list on a wide window
- Operator steps: none

## Membership page uses the same left spacing as other pages

- Surfaces: web
- Change: Membership content fills the standard main column. The notice, the questions line, and the purchase button start at that left edge. The Free versus Premium table stops at 800px and stays on that edge. The expiry card still centers its date inside the card.
- Who notices: anyone opening Membership
- Operator steps: none

## Signed-out login prompt uses the page column

- Surfaces: web
- Change: My Profile and My Clips, signed out, place "Log in to use this feature." in the standard page column, so the sentence starts at the same top and left inset as other page content. The prompt no longer adds its own top margin, so a prompt that already sat in that column (Queues, History, Recommendations, Add by RSS, playlists, and subscribed lists) does not stack a second gap above the sentence. Login dialogs stay centered in the dialog.
- Who notices: anyone who opens a signed-out page that asks them to log in
- Operator steps: none

## Track titles ellipsize inside the row

- Surfaces: web
- Change: Track list rows keep the title and the artist or album line inside the text area. A long line ends in an ellipsis before the more button, an Add by RSS mark, or the end of the row. Artwork and the more button keep their size. The full title stays in the row for a screen reader. Browse Tracks, album tracks, person Tracks, queue, playlist, and Add by RSS tracks share this row.
- Who notices: anyone looking at a track with a long title
- Operator steps: none

## Search and filter marks use the placeholder color

- Surfaces: web, mobile
- Change: The subscribed podcasts filter and the browse directory filter show a filter icon at the left of the field, in the same place as the search field's magnifying glass. On web that glass is no longer a button; typing still searches. Both marks use the placeholder color. Mobile list filters and browse filters keep their funnel, and that funnel and the search glass use the placeholder color.
- Who notices: anyone using search or a list filter on web or mobile
- Operator steps: none

## Hide empty About and Summary chips

- Surfaces: web, mobile
- Change: Podcast, album, artist, and Add by RSS channel pages omit About when there is no description prose. On mobile, About stays when the channel has an RSS or website link, because those links are in that section. Episode, track, livestream, and full-player pages omit Summary when the item has no description prose. The open section moves to the first chip still offered. A chip row with nothing left to offer is not shown. On mobile, Summary stays up while notes are still loading unless this item was already learned to have none.
- Who notices: listeners on shows, albums, artists, episodes, tracks, and livestreams whose About or Summary has no text
- Operator steps: none
