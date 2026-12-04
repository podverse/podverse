**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 35 — Mobile episode and track detail: public reads skip the token refresh

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R5, R31, R13, R16, R23

## Runs after

30

## Why

The next tap from a podcast or album screen is an episode or a track. `EpisodeDetailScreen` and
`TrackDetailScreen` paint from the device when the item is stored, then lazy-correct from the
server; an item opened from Browse is not stored, so its first paint is the item GET. Both read
through `requestWithMobileAuthRefresh`, so a stale token adds a refresh round trip first. They
already read auth through `authRef`, so a refresh does not reload them; only the wait remains.

The episode section panes (`useEpisodeSectionPanes`) also gate, and their `loadTab` and
`loadMoreClips` callbacks list `accessToken`, `clearSession`, `refreshToken`, and `setTokens`. A
refresh during a tab's fetch rebuilds `loadTab`, the tab effect runs again, and because
`loadedTabs[tab]` is not set yet the same pane is fetched a second time.

Every one of these reads returns the same body for every viewer (checked in the API): item GET,
channel GET, chapters (`ItemController.parseAndGetChapters`), soundbites by item, public clips by
item, and the transcript (`ItemTranscriptController`). Plan 30 made `requestWithoutMobileAuth` the
contract for that shape.

Out of scope: `ClipDetailScreen`. `reqClipGet` reads a clip by id, which can be the owner's
private clip, so it keeps the gate.

## Changes

### 1. `apps/mobile/src/screens/episode/EpisodeDetailScreen.tsx`

- Import `requestWithoutMobileAuth` from `'../../auth'` in place of `requestWithMobileAuthRefresh`.
- In the load function that starts `const auth = authRef.current;` (about line 321): the item GET
  (about line 357), the channel GET (about line 366), and both `replaceScreenIfMerged` loaders
  (about lines 380–382) call `requestWithoutMobileAuth(async (api) => …)` with the same bodies.
- Delete `const auth = authRef.current;`, the `authRef` declaration (about lines 219–220), and the
  `accessToken`, `clearSession`, `refreshToken`, `setTokens` fields of the `useAuth()` destructure
  (about line 203); keep `status` and anything else still used.

### 2. `apps/mobile/src/screens/track/TrackDetailScreen.tsx`

- Same edits: item GET (about line 404), channel GET (about line 413), both merge loaders (about
  lines 426–428), and the transcript read (about line 547) use `requestWithoutMobileAuth`.
- Delete `authRef` (about lines 287–288), `const auth = authRef.current;` (about line 377), and the
  unused `useAuth()` fields (about line 274); keep `status`.

### 3. `apps/mobile/src/screens/episode/useEpisodeSectionPanes.ts`

- Import `requestWithoutMobileAuth` from `'../../auth'`; drop `requestWithMobileAuthRefresh`.
- The five reads (chapters about line 175, soundbites about 188, clips about 207, transcript about
  229, next clips page about 318) become
  `requestWithoutMobileAuth(async (api) => …)` with the same request bodies; the inline
  `{ accessToken, clearSession, refreshToken, setTokens }` objects go away.
- Remove `accessToken`, `clearSession`, `refreshToken`, `setTokens` from the `loadTab` and
  `loadMoreClips` dependency lists and delete the `useAuth()` call (about line 75) if nothing else
  in the hook uses it.

## Must stay true

- Stored-first paint, the lazy-correct comparison, and Offline Mode branches are unchanged.
- A merged item or channel still replaces the screen.
- Pane loading, empty, and error states are unchanged.
- Queue markers, play state, and every write on these screens behave exactly as before (R23).

## Files

apps/mobile/src/screens/episode/EpisodeDetailScreen.tsx
apps/mobile/src/screens/track/TrackDetailScreen.tsx
apps/mobile/src/screens/episode/useEpisodeSectionPanes.ts

## Tests

No new unit test (wrapper swaps and dependency lists in screens and a hook with no renderer in the
mobile unit tier). Existing Maestro `apps/mobile/e2e/podcast-episode.yaml` (opens
`episode-detail-screen` from `podcast-episode-row-0` and walks its tabs) and
`apps/mobile/e2e/show-notes.yaml` must keep passing unchanged. If an existing unit test mocks
`requestWithMobileAuthRefresh` for `useEpisodeSectionPanes`' helpers (`loadEpisodeChaptersPane`
and siblings take a loader function, so they should not), update the mock to the new wrapper.

## Release scratchpad

```markdown
## Mobile episode and track screens load without waiting on a token refresh

- Surfaces: mobile
- Change: Episode and track screens fetch the item, its channel, chapters, official clips, clips,
  and transcript without a bearer, so they never wait on an access-token refresh. A refresh while
  an episode tab is loading no longer fetches that tab twice.
- Who notices: signed-in listeners opening an episode or track after the app sat open or in the
  background for more than about 15 minutes, most of all from Browse
- Operator steps: none
```
