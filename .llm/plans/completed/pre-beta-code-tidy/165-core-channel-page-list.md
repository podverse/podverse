**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Core channel page list

`CoreArtists`, `CoreAlbums`, and `CorePodcasts` share the login message, the pagination shell, and the scroll-to-top. Each one still chooses its own nodes. `CorePodcasts` also passes unseen badges into those nodes. Move the shell into one component. The three public components stay, and their props stay.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Core/CoreChannelPageList.tsx
- apps/web/src/components/Core/CoreChannelPageList.test.tsx
- apps/web/src/components/Core/Artist/CoreArtists.tsx
- apps/web/src/components/Core/Artist/Album/CoreAlbums.tsx
- apps/web/src/components/Core/Podcast/CorePodcasts.tsx

## Tests

Add `CoreChannelPageList.test.tsx` before editing the three page components. Import `CoreArtists`, `CoreAlbums`, and `CorePodcasts`. Use `render`, `rerender`, and `cleanup` from `@testing-library/react`. Use `vi.hoisted` for the mock functions.

Mock `next-intl` so `useTranslations` returns `(key: string) => key`. Mock `../../contexts/Modals` so `setModalAuthLogin` is a `vi.fn`. Mock `../../utils/scroll` so `scrollMainToTop` is a `vi.fn`. Mock `../../contexts/Navigation` so `checkBackNavFlag` is a `vi.fn` returning `false` unless a case sets it to `true`.

Mock the node modules with stubs that record props and render a test id. Paths are from this test file:

- `./Artist/CoreArtistNodes` and `../Common/Artist/CommonArtistNodes`
- `./Artist/Album/CoreAlbumNodes` and `../Common/Artist/Album/CommonAlbumNodes`
- `./Podcast/CorePodcastNodes` and `../Common/Podcast/CommonPodcastNodes`

`channels` is `[{ id: 1 }]` and `[{ id: 2 }]` with one `as unknown as DTOChannel[]`. `items`, when used, is `[{ id: 'a' }]` with one `as unknown as` to that page's list item array (`ArtistListItem[]`, `AlbumListItem[]`, or `PodcastListItem[]`). No other assertion.

Shared render args: `page` `1`, `totalPages` `1`, `setPage` a `vi.fn`, `viewSelected` `'rows'`, `type` `'global'`. `CorePodcasts` also takes `category` `null`.

Lock these results on `CoreArtists`, then `CoreAlbums`, then `CorePodcasts`:

- `showSubscribeMessage` true: the document contains `login_for_subscriptions` and a button named `login`. The core node stub and the common node stub are not in the document. Clicking the button calls `setModalAuthLogin` with `{ isOpen: true }`.
- `showSubscribeMessage` false and `items` omitted: the core node stub is in the document. The common node stub is not. For `CorePodcasts`, the core stub receives `channels`, `viewSelected`, and `unseenBadges` when that prop is passed. Artists and albums do not pass `unseenBadges`.
- `showSubscribeMessage` false and `items` set: the common node stub receives those `items` and `viewSelected`. The core node stub is not in the document.
- Scroll, back flag false: the first render does not call `scrollMainToTop`. A new `channels` array on `rerender`, with `items` still omitted, calls it once.
- `items` is a stable array and `channels` changes: `scrollMainToTop` is not called. The dependency is `items ?? channels`. A new `items` array calls it once when the back flag is false.
- Back flag true on the first render only: the second `channels` array does not scroll. A third new `channels` array, with `items` omitted, calls `scrollMainToTop` once.

No API integration test. No Playwright spec. Each page still loads its own channels and still parses its own query.

## Release scratchpad

none

## Issue

none

## Change

Create `CoreChannelPageList.tsx`. Named export `CoreChannelPageList`. `'use client'`. No default export.

```tsx
type CoreChannelPageListProps = {
  page: number;
  setPage: (page: number) => void;
  totalPages: number;
  showSubscribeMessage: boolean;
  scrollTarget: readonly unknown[];
  listNodes: React.ReactNode;
};
```

Copy the hook and return from `CoreArtists`. `scrollTarget` is the effect dependency. Keep the back-navigation ref and both comments that are in `CorePodcasts` today:

```tsx
// Skip scroll on the first effect run when returning via back navigation.
// Check synchronously during render to capture the flag before it's cleared
```

```tsx
// Skip scroll-to-top once if this is a back navigation
```

`showCallToAction` is `showSubscribeMessage`. `showPagination` is `!showSubscribeMessage`. Import `styles` from `../../styles/components/Common/List/Podcasts/ListPodcasts.module.scss` and pass `styles.paginationControls`. Put `listNodes` inside `Pagination` as the only nested content.

Each page keeps its props type, including fields the body does not read (`type` on all three, `category` on podcasts). Do not remove those fields. Callers still pass them.

Each page still builds `listNodes` the way it does today, before the return:

- `CoreArtists`: `CoreArtistNodes` when `items` is `undefined`, otherwise `CommonArtistListNodes`.
- `CoreAlbums`: `CoreAlbumNodes` or `CommonAlbumListNodes`, with the same `=== undefined` check.
- `CorePodcasts`: `CorePodcastNodes` with `channels`, `unseenBadges`, and `viewSelected`, or `CommonPodcastListNodes` with `items` and `viewSelected`.

`scrollTarget` stays `items ?? channels`, computed in the page and passed in. The page return is one `CoreChannelPageList` element. Delete the hook, the translations, the modal call, and the pagination from the three pages. Keep `'use client'`.

## Do not

- Do not edit the dropdown config files or the list SSR files from plans 121, 122, and 123.
- Do not point `CoreEpisodes`, `CoreTracks`, or `CoreLivestreams` at this component. Episodes and tracks use `ListEpisodes.module.scss` and an optional `showSubscribeMessage`. Livestreams returns `NoResults` when the first page is empty.
- Do not move `unseenBadges` into `CoreChannelPageList`. Only `CorePodcasts` has that prop, and it stays on `CorePodcastNodes`.
- Do not drop `type` or `category` from the public props. They are unused by the render and still part of the caller contract.
