**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 32 — Mobile album and artist screens: public reads skip the refresh and a refresh does not reload

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R5, R31, R32, R13, R16, R23

## Runs after

30

## Why

Albums and artists are the music form of the podcast screen and have the same two problems plan 31
fixes there. Each builds `authContext` with `useMemo` on `accessToken` and lists it in every
loader. When a stale token refreshes, `setTokens` changes `accessToken` and the channel, tracks,
and podroll load again. On the album Tracks tab that reload shows the full-list spinner, because
`loadTracks` sets `isTracksLoading` on every non-refresh load. Every read also waits one refresh
round trip first.

Which reads vary by viewer (checked in the API controllers):

- Channel GET, item GET, podroll, live items by channel, and the publisher feed remote items
  (`PublisherFeedController.getPublisherFeedRemoteItemsForChannel`): **no**. They become
  `requestWithoutMobileAuth`.
- Season track list `reqItemGetManyByChannelBySeason` (both pages): **yes**. It goes through
  `ItemController.episodeListChannel`, which answers an archived feed with the viewer's follow
  link. It keeps `requestWithMobileAuthRefresh`, reading auth through a ref so a refresh does not
  reload the list.
- Subscribe, notifications, follow, and `accountSync`: writes, unchanged on `authContext`.

## Changes

### 1. `apps/mobile/src/screens/album/AlbumDetailScreen.tsx`

- Import `requestWithoutMobileAuth` with `requestWithMobileAuthRefresh` from `'../../auth'`.
- Below the `authContext` memo (about line 274), add the ref pattern already used in
  `EpisodeDetailScreen`:

```ts
/** Gated reads use the latest tokens without reloading when a refresh replaces them. */
const authRef = useRef(authContext);
authRef.current = authContext;
```

- `loadChannel` (about lines 372–430): channel GET and both `replaceScreenIfMerged` loaders use
  `requestWithoutMobileAuth`. Dependencies: `[albumId, navigation, offlineModeEnabled]`.
- `loadTracks` (about lines 442–504): run the season list and the live items together, with the
  same failure semantics as today (either rejection fails the load):

```ts
const [seasonResponse, liveItems] = await Promise.all([
  requestWithMobileAuthRefresh(authRef.current, async (api) =>
    api.reqItemGetManyByChannelBySeason({
      idOrIdText: albumId,
      page: FIRST_PAGE,
      range: sort === 'top' ? range : null,
      sort,
    })
  ),
  requestWithoutMobileAuth(async (api) => api.reqLiveItemGetManyByChannel(albumId)),
]);
```

  Dependencies drop `authContext`: `[albumId, offlineModeEnabled, range, readStoredTracks, sort]`.
- `loadNextTracksPage` (about lines 506–542): the season read uses `authRef.current`; dependencies
  drop `authContext`.
- `loadPodroll` (about lines 567–588): `requestWithoutMobileAuth`; dependencies `[albumId]`.
- Leave the `authContext` memo and its uses at about lines 720, 765, 779, 798 (subscribe and
  follow writes) unchanged.

### 2. `apps/mobile/src/screens/artist/ArtistDetailScreen.tsx`

- Import `requestWithoutMobileAuth` with `requestWithMobileAuthRefresh` from `'../../auth'`.
- `loadRows` (about lines 360–444): the `reqPublisherFeedGetRemoteItemsForChannel` read and both
  `replaceScreenIfMerged` loaders use `requestWithoutMobileAuth`. Dependencies:
  `[artistId, navigation, offlineModeEnabled]`.
- `loadPodroll` (about lines 450–472): `requestWithoutMobileAuth`; dependencies `[artistId]`.
- Leave `authContext` and its uses at about lines 620, 634, 655 (follow and unsubscribe writes)
  unchanged. No ref is needed in this file: no gated read remains in a loader.

## Must stay true

- Offline Mode branches are unchanged (stored tracks, stored artist rows, no request).
- The tracks generation guard (`tracksGenerationRef`) still drops a superseded load.
- A failed live-items read still fails the first tracks page, as today; this plan changes timing,
  not failure handling.
- Subscribe state, follow, notifications, and membership gates behave exactly as before (R23).

## Files

apps/mobile/src/screens/album/AlbumDetailScreen.tsx
apps/mobile/src/screens/artist/ArtistDetailScreen.tsx

## Tests

No new unit test, for the same reason as plan 31 (wrapper swaps and dependency lists inside
screens with no component renderer in the mobile unit tier). The two reads in `loadTracks` keep
their merge through `removeDuplicateItems([...liveItems, ...seasonResponse.data])`, so the row
order is unchanged.

Existing Maestro coverage of music detail screens must keep passing; no flow change.

## Release scratchpad

```markdown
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
```
