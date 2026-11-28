**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Core channel list item

`CorePodcastRow` and `CorePodcastGridNode` build the same `PodcastListItem`. The artist pair builds the same `ArtistListItem`. The album pair builds the same `AlbumListItem`. A field added on the row and not on the grid would show in one layout only. Move each object into one function. The six components stay, and each still renders its own row or grid component.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Core/coreChannelListItem.ts
- apps/web/src/components/Core/coreChannelListItem.test.tsx
- apps/web/src/components/Core/Podcast/CorePodcastRow.tsx
- apps/web/src/components/Core/Podcast/CorePodcastGridNode.tsx
- apps/web/src/components/Core/Artist/CoreArtistRow.tsx
- apps/web/src/components/Core/Artist/CoreArtistGridNode.tsx
- apps/web/src/components/Core/Artist/Album/CoreAlbumRow.tsx
- apps/web/src/components/Core/Artist/Album/CoreAlbumGridNode.tsx

## Tests

Add `coreChannelListItem.test.tsx` before editing the six components. Import `toCorePodcastListItem`, `toCoreArtistListItem`, and `toCoreAlbumListItem`. Also render the six components. Use `render` and `cleanup` from `@testing-library/react`, and `vi.hoisted` so each presentational stub records the `item` it receives.

Mock these modules from this test file:

- `../Common/Podcast/CommonPodcastRow` — `CommonPodcastListRow`
- `../Common/Podcast/CommonPodcastGridNode` — `CommonPodcastListGridNode`
- `../Common/Artist/CommonArtistRow` — `CommonArtistListRow`
- `../Common/Artist/CommonArtistGridNode` — `CommonArtistListGridNode`
- `../Common/Artist/Album/CommonAlbumRow` — `CommonAlbumListRow`
- `../Common/Artist/Album/CommonAlbumGridNode` — `CommonAlbumListGridNode`

The channel fixture may use `as unknown as DTOChannel` once. No other assertion. Set `id` `7`, `id_text` `'ch7'`, `title` `'Named'`, `channel_images` `[]`, and `channel_about` with `last_pub_date` `'2026-01-02T00:00:00.000Z'` and `author` `'Ada'`.

`imageCandidates` equals `buildDTOChannelImageLoadCandidates(channel.channel_images, IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET, 'lesser')` for all three functions. Href uses `ROUTES` from `../../constants/routes`.

- `toCorePodcastListItem`: `id` `'7'`, `title` `'Named'`, `href` `` `${ROUTES.PODCAST}/ch7` ``, `lastPubDate` the date string. The object has no `unseenBadge` property.
- `toCoreArtistListItem`: the same `id`, `title`, `href` with `ROUTES.ARTIST`, and `lastPubDate`. `showSubtitle` is `true`.
- `toCoreAlbumListItem`: the same `id` and `title`, `href` with `ROUTES.ALBUM`, `subtitle` `'Ada'`. The object has no `lastPubDate`, no `showSubtitle`, and no `showAddByRssMarker`.

Then `title` `null`, `channel_about` omitted:

- Podcast and artist `title` is `''`. Podcast and artist `lastPubDate` is `null`. Artist `showSubtitle` is `false`.
- Album `title` is `''` and `subtitle` is `null`.

Rendering each component with that channel passes the matching function's return value as `item`. `CorePodcastRow` and `CorePodcastGridNode` pass the same podcast item. The artist pair passes the same artist item. The album pair passes the same album item.

No API integration test. No Playwright spec. The visible row and grid markup stay in the Common components.

## Release scratchpad

none

## Issue

none

## Change

Create `coreChannelListItem.ts`. No `'use client'`. Named exports only. It does not render.

`toCorePodcastListItem(channel: DTOChannel): PodcastListItem` returns the object `CorePodcastRow` builds today:

- `id`: `String(channel.id)`
- `title`: `channel.title ?? ''`
- `imageCandidates`: `buildDTOChannelImageLoadCandidates(channel.channel_images, IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET, 'lesser')`
- `href`: `` `${ROUTES.PODCAST}/${channel.id_text}` ``
- `lastPubDate`: `channel.channel_about?.last_pub_date ?? null`

`toCoreArtistListItem` returns that same set, with `ROUTES.ARTIST`, plus `showSubtitle: Boolean(channel.channel_about?.last_pub_date)`.

`toCoreAlbumListItem` returns `id`, `title`, `imageCandidates`, `href` with `ROUTES.ALBUM`, and `subtitle: channel.channel_about?.author ?? null`.

Import `DTOChannel` as a type from `@podverse/helpers`, and `buildDTOChannelImageLoadCandidates` as a value from `@podverse/helpers`, on separate lines. Import `IMAGES` from `../../constants/images` and `ROUTES` from `../../constants/routes`. Import the three list item types from their current `types` modules.

Each component keeps its `Props` (`channel: DTOChannel`) and its export name. The body becomes one element. `CorePodcastRow` renders `<CommonPodcastListRow item={toCorePodcastListItem(channel)} />`. `CorePodcastGridNode` renders `<CommonPodcastListGridNode item={toCorePodcastListItem(channel)} />`. The artist and album pairs do the same with their functions and their current Common components. Delete the local `url`, `imageCandidates`, and `item` variables. Keep `'use client'` on the six components.

## Do not

- Do not set `unseenBadge` on the podcast item. `CorePodcastNodes` passes badges separately.
- Do not set `showAddByRssMarker` on the album item.
- Do not give the album function `lastPubDate` or `showSubtitle`. Album uses `author` as `subtitle`.
- Do not change the image size. All three functions keep `IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET` and `'lesser'`.
- Do not merge the row component with the grid component. They stay separate elements.
