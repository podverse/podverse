**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Core subscribed item page

`CoreEpisodes` and `CoreTracks` take the same props and render the same login message, pagination, and scroll-to-top. The only difference is which node components they put inside the pagination. Move that page into one component. Each public component stays, and `EpisodesPageList` and `TracksPageList` stay.

## Rows

R46, R47, R48

## Runs after

none

## Files

- apps/web/src/components/Core/CoreSubscribedItemPage.tsx
- apps/web/src/components/Core/CoreSubscribedItemPage.test.tsx
- apps/web/src/components/Core/Podcast/Episodes/CoreEpisodes.tsx
- apps/web/src/components/Core/Artist/Album/Track/CoreTracks.tsx

## Tests

Add `CoreSubscribedItemPage.test.tsx` before changing `CoreEpisodes` or `CoreTracks`. Import those two public components. Use `render`, `rerender`, and `cleanup` from `@testing-library/react`. Use `vi.hoisted` for the mock functions.

Mock `next-intl` so `useTranslations` returns `(key: string) => key`. The visible strings are then `login_for_subscriptions` and `login`.

Mock `../../contexts/Modals` so `useModals` returns `{ setModalAuthLogin }` as a `vi.fn`. Mock `../../utils/scroll` so `scrollMainToTop` is a `vi.fn`. Mock `../../contexts/Navigation` so `checkBackNavFlag` is a `vi.fn` that returns `false` unless a case sets it to `true`. Do not load `next/navigation`.

Mock the four node modules from this test file. Stubs record props and render a test id:

- `../Subscribed/SubscribedEpisodeNodes`
- `../Subscribed/SubscribedTrackNodes`
- `./Podcast/Episodes/CoreEpisodeNodes`
- `./Artist/Album/Track/CoreTrackNodes`

A node stub's props are enough. Do not build a full `DTOItem` tree. `items` can be `[{ id: 1 }]` and `[{ id: 2 }]` cast once with `as unknown as DTOItem[]`, matching the fixture escape hatch in `useQueueResourceUpdateNowPlaying.test.tsx`. `entries` can be an empty array or `[{ source: 'server' }] as unknown as SubscribedItemEntry[]`. No other assertion.

`channel` is `null`. `page` is `1`. `totalPages` is `1`. `setPage` is a `vi.fn`. `viewSelected` is `'rows'`. `showChannelInfo` is `true`.

Lock these results for `CoreEpisodes`, then the same results for `CoreTracks` with the track stubs:

- `showSubscribeMessage` true: the document contains `login_for_subscriptions` and a button named `login`. Neither node stub is in the document. Clicking the button calls `setModalAuthLogin` with `{ isOpen: true }`.
- `showSubscribeMessage` omitted: the subscribed stub is not in the document. The core stub receives `channel` `null`, the `items` array, `viewSelected` `'rows'`, and `showChannelInfo` `true`.
- `entries` set, including an empty array: the subscribed stub receives that `entries` value, `viewSelected`, and `showChannelInfo`. The core stub is not in the document. `entries={[]}` is defined, so it takes the subscribed branch.
- Scroll, back flag false: the first render does not call `scrollMainToTop`. `rerender` with a new `items` array calls it once. `useSkipInitialEffect` skips the mount run. The callback runs on the next dependency change.
- Scroll, `checkBackNavFlag` returns `true` on the first render only: the second `items` array does not call `scrollMainToTop`. A third new `items` array calls it once.
- `entries` is a stable array and `items` changes: `scrollMainToTop` is not called. The dependency is `entries ?? items`. A new `entries` array on the next render calls it once when the back flag is false.
- `showSubscribeMessage` true and a second new `items` array: `scrollMainToTop` still runs. The effect is not inside the login branch.

No API integration test. No Playwright spec. Pagination still wraps the nodes. The node components still decide the rows.

## Release scratchpad

none

## Issue

none

## Change

Create `CoreSubscribedItemPage.tsx`. Named export `CoreSubscribedItemPage`. `'use client'`. No default export.

Props are the `Props` type in `CoreEpisodes.tsx` today, plus:

```tsx
SubscribedNodes: React.ComponentType<{
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
}>;
CoreNodes: React.ComponentType<{
  channel: DTOChannel | null;
  items: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
}>;
```

Copy the body of `CoreEpisodes`. Keep both comments:

```tsx
// Skip scroll on the first effect run when returning via back navigation.
```

```tsx
// Skip scroll-to-top once if this is a back navigation
```

Keep `useRef(checkBackNavFlag())`, `useSkipInitialEffect`, and the dependency `[entries ?? items]`. Keep `showCallToAction = showSubscribeMessage` and `showPagination = !showSubscribeMessage`. Do not coerce `undefined` to `false` before those lines. `undefined` is already falsy, and `!undefined` is `true`.

Import `styles` from `../../styles/components/Common/List/Podcasts/Episodes/ListEpisodes.module.scss` and pass `styles.paginationControls`. Render `<SubscribedNodes />` and `<CoreNodes />` as elements, with the same props `CoreEpisodes` passes today. The subscribed element is used when `entries !== undefined`.

`CoreEpisodes` keeps its `Props` type, its export name, and `'use client'`. It returns:

```tsx
<CoreSubscribedItemPage
  {...props}
  SubscribedNodes={SubscribedEpisodeNodes}
  CoreNodes={CoreEpisodeNodes}
/>
```

`CoreTracks` does the same with `SubscribedTrackNodes` and `CoreTrackNodes`. Delete the hook, translation, modal, and pagination code from both files.

## Do not

- Do not edit `EpisodesPageList.tsx` or `TracksPageList.tsx`.
- Do not point `CoreLivestreams`, `CoreArtists`, `CoreAlbums`, or `CorePodcasts` at this component. Livestreams has an empty state and a different entry type. The channel pages use `ListPodcasts.module.scss` and a required `showSubscribeMessage`.
- Do not scroll on mount. `useSkipInitialEffect` already skips that run.
- Do not clear the back-navigation flag from `sessionStorage`. This component only reads `checkBackNavFlag` and then ignores the next scroll.
