**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 31 — Mobile podcast screen: public reads skip the refresh and a refresh does not reload the channel

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R31, R32, R5, R13, R16, R23

## Runs after

30

## Why

Opening a podcast on mobile while signed in with a stale access token waits one refresh round trip
before the channel GET leaves the device. When that refresh lands, `setTokens` changes
`accessToken`; `PodcastDetailScreen` builds `authContext` with `useMemo` on `accessToken`,
`loadChannel` lists `authContext`, and the effect `useEffect(() => { void loadChannel(); },
[loadChannel])` runs the channel GET a second time. The section panes already read auth through a
ref, so they do not reload, but they still wait for the refresh.

The channel GET (`ChannelController.getByIdOrIdText`), the item GET used by the merge redirect,
podroll, remote items, official clips (soundbites by channel), public clips by channel, and live
items by channel all return the same body for every viewer. Plan 30 made
`requestWithoutMobileAuth` the contract for that shape and exported it from `apps/mobile/src/auth`.

The episode list sync (`syncDirectoryChannelOrDropGone` and `extendDirectoryChannelOrDropGone`)
**keeps** the refresh gate: an archived feed answers with the viewer's follow link, and a signed-in
404 drops the account follow. The subscribe toggle and every other write keep `authContext`.

## Changes

### 1. `apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx` — `loadChannel`

- Import `requestWithoutMobileAuth` with `requestWithMobileAuthRefresh` from `'../../auth'`.
- Start the channel GET at the same time as the stored-soundbite probe instead of after it. Shape:

```ts
/** Module scope, beside the other local types in this file. */
type ChannelLoadResult = { ok: true; response: DTOChannel } | { error: unknown; ok: false };

const loadChannel = useCallback(async () => {
  try {
    const channelRequest: Promise<ChannelLoadResult> | null = offlineModeEnabled
      ? null
      : requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(podcastId)).then(
          (response): ChannelLoadResult => ({ ok: true, response }),
          (error: unknown): ChannelLoadResult => ({ error, ok: false })
        );
    const soundbites = await readHasStoredSoundbites(podcastId);
    setHasSoundbites(soundbites);
    setHasCheckedSoundbites(true);

    if (channelRequest === null) {
      // existing Offline Mode branch, unchanged
      return;
    }

    const result = await channelRequest;
    if (result.ok) {
      const response = result.response;
      // existing success body, unchanged
    } else {
      const error = result.error;
      // existing catch body, unchanged, except the two merge loaders below
    }
  } finally {
    setIsChannelLoading(false);
  }
}, [navigation, offlineModeEnabled, podcastId]);
```

  The settled `ChannelLoadResult` keeps a rejected GET from becoming an unhandled rejection while
  the soundbite probe is awaited. Import `DTOChannel` as a type from `@podverse/helpers` if the file
  does not already. No `as` casts.
- In the `replaceScreenIfMerged` call inside that failure branch, change `loadChannel` and
  `loadItem` to `requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(idText))` and
  `requestWithoutMobileAuth(async (api) => api.reqItemGetByIdOrIdText(idText))`.
- The dependency list drops `authContext`: `[navigation, offlineModeEnabled, podcastId]`.
- Keep `authContext` (`useMemo` at about line 239) for the subscribe toggle, `accountSync`, and
  the follow write; those are writes and stay gated.
- Update the doc comment above `loadChannel` with one sentence: "The channel is the same for every
  viewer, so it goes out with no bearer and an access-token refresh does not read it again."

### 2. `apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx`

- The channel GET effect (about lines 66–86) calls
  `requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(podcastId))` and its
  dependency list becomes `[podcastId]`.
- Keep `authContext` for the feed check write (about line 133).

### 3. `apps/mobile/src/screens/podcast/sections/usePodcastSectionRows.ts`

- Both reads (first page, about line 87; next page, about line 134) call
  `requestWithoutMobileAuth(async (api) => fetchPage(api, n))`.
- Delete `authRef`, the `useAuth` import and call, and the `requestWithMobileAuthRefresh` import.
- In the hook's doc comment, replace "A refreshed access token is read from a ref, so it does not
  start the section again." with "Every section here is the same for every viewer, so its pages go
  out with no bearer and never wait on, or restart after, an access-token refresh. A `fetchPage`
  that needs the session does not belong in this hook."
- Consumers (`RemoteItemListPane` for podroll and remote items, `PodcastOfficialClipsSection`,
  `PodcastClipsSection`, and the album remote-items pane) need no edit; each `fetchPage` is a
  public read.

### 4. `apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx` — live items only

- In `loadEpisodes`, the `livePromise` becomes
  `requestWithoutMobileAuth(async (api) => api.reqLiveItemGetManyByChannel(channelIdText))`.
- Leave `syncDirectoryChannelOrDropGone(authRef.current, …)` and
  `extendDirectoryChannelOrDropGone(authRef.current, …)` exactly as they are.
- Do not change the loading or spinner flow here; plan 33 owns that.

## Must stay true

- Subscribe state, the notification bell, follow writes, and membership gates on this screen
  behave exactly as before (R23); only the reads above change.
- Offline Mode: `loadChannel` still takes the existing stored-copy branch without a request.
- A merged channel still replaces the screen.
- A failed channel GET is still quiet (sections keep their own states).

## Files

apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx
apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx
apps/mobile/src/screens/podcast/sections/usePodcastSectionRows.ts
apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx

## Tests

No new unit test. These are wrapper swaps and dependency-list edits inside React screens, and the
mobile unit tier has no component renderer (**mobile-test-economics**: the cheapest rung that can
hold "the screen loads" is the existing Maestro flow). The contract that decides which reads may
skip the gate is tested in plan 30.

Existing coverage that must keep passing: Maestro `apps/mobile/e2e/podcast-episode.yaml` (opens a
podcast, sees `podcast-episode-row-0`, walks the sections) and `apps/mobile/e2e/offline-mode.yaml`.

## Release scratchpad

```markdown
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
```
