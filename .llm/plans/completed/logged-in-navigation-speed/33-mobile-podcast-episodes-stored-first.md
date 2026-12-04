**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 33 — Mobile podcast episodes: show stored rows right away, update when sync finishes

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R22, R5, R13, R16, R23

## Runs after

31

## Why

`PodcastEpisodesSection` `loadEpisodes` reads the stored episode window from SQLite, then awaits
`syncDirectoryChannelOrDropGone` (one API round trip, plus a token refresh first when the token is
stale), re-reads the window, and only then publishes rows and clears `isInitialLoading`. A podcast
whose episodes are already on the device shows the full-list spinner for the whole sync.

Operator answer (R22): show the stored episodes right away, update when the network sync finishes
(the list may shift slightly), and show no spinner while stored rows exist. That is also the
**mobile-data-layer** § Cache first, then lazy-correct from the server contract, including
"apply the server copy only when it differs" through `shouldReplaceCachedValue` in
`apps/mobile/src/lib/cachedValue.ts`.

## The one coupling to respect: unseen dots

`PodcastDetailScreen` passes `visitLastSeenAtMs`, which is `undefined` until
`channelSeenRepository.markSeen` resolves. `itemRowShowsUnseenDot` draws no dot while it is
`undefined`. Today rows always paint long after that read, so the dots are there on first paint.
Painting stored rows before it resolves would make the dots pop in a frame later, a visible change
to seen marks (R23). So the early paint waits for `visitLastSeenAtMs !== undefined` (one local
SQLite read). If that read never resolves (it has no catch today), the list still paints when the
sync finishes, exactly as it does now.

## Changes — `apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx`

Plan 31 already moved the live-items read to `requestWithoutMobileAuth`; keep that.

### State and refs

- Add `const [isSyncingStored, setIsSyncingStored] = useState<boolean>(false);` — true while a
  first load has published stored rows and its network sync is still running.
- Add `const loadRequestIdRef = useRef<number>(0);` — the latest `loadEpisodes` call. Every state
  write after an `await` checks that its id is still current (input-rate-control: a sort change or
  pull-to-refresh during a slow sync must not be overwritten by the older call).
- Import `shouldReplaceCachedValue` from `'../../../lib/cachedValue'`.

### `loadEpisodes` — new flow

```ts
const loadEpisodes = useCallback(
  async ({ source }: { source: 'initial' | 'refresh' | 'retry' }) => {
    loadRequestIdRef.current += 1;
    const requestId = loadRequestIdRef.current;
    const isCurrent = () => requestId === loadRequestIdRef.current;

    if (source === 'refresh') {
      setIsRefreshing(true);
    } else {
      setIsRefreshing(false);
      setIsInitialLoading(true);
    }
    setIsSyncingStored(false);
    setErrorKey(null);

    try {
      const storedBefore = await fetchStoredEpisodes();
      if (!isCurrent()) {
        return;
      }
      const storedCount = storedBefore.length;
      const paintedStored = source !== 'refresh' && storedCount > 0;
      if (paintedStored) {
        setStoredItems(storedBefore);
        setIsSyncingStored(true);
        setIsInitialLoading(false);
      }

      try {
        const livePromise = requestWithoutMobileAuth(async (api) =>
          api.reqLiveItemGetManyByChannel(channelIdText)
        );
        const outcome = await syncDirectoryChannelOrDropGone(authRef.current, channelIdText, {
          channelTitle: channelTitleRef.current,
        });
        if (!isCurrent()) {
          void livePromise.then(
            () => undefined,
            () => undefined
          );
          return;
        }
        // gone / remapped branch: unchanged, but publish `stored` through the helper below
        // success branch: unchanged order (hasMore, re-read stored, await live), then publish
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        if (storedCount === 0 || source !== 'initial') {
          throw error;
        }
        // unchanged: keep storedBefore, empty live items
      }
    } catch {
      if (!isCurrent()) {
        return;
      }
      failedLoadRef.current = 'first';
      setErrorKey('errors.generic');
    } finally {
      if (isCurrent()) {
        setIsRefreshing(false);
        setIsInitialLoading(false);
        setIsSyncingStored(false);
      }
    }
  },
  [channelIdText, fetchStoredEpisodes]
);
```

Exact rules for the parts marked "unchanged":

- Every `await` inside the inner `try` (the re-read `fetchStoredEpisodes()` and `await
  livePromise`) is followed by `if (!isCurrent()) return;`.
- Publishing the re-read window: when `paintedStored` is true, call `setStoredItems(stored)` only
  when `shouldReplaceCachedValue(storedBefore, stored)` is true; otherwise always call
  `setStoredItems(stored)`. Same rule in the `gone`/`remapped` branch.
- Live items publish with the post-sync rows, as today (one update after first paint, not two).
  `setLiveItems` always runs on success, and `setLiveItems([])` in the gone/remapped and
  silent-failure branches, as today.
- The silent-failure branch (`storedCount > 0 && source === 'initial'`) no longer calls
  `setStoredItems(storedBefore)`: those rows are already on screen from the early paint. It still
  calls `setLiveItems([])` and sets `failedLoadRef.current = null`.
- `failedLoadRef.current = null` placements are unchanged.

### Render

Pass the list's loading flag as:

```tsx
isInitialLoading={isInitialLoading || (isSyncingStored && visitLastSeenAtMs === undefined)}
```

so rows wait for the seen timestamp before their first paint, and the spinner never shows once
stored rows and the timestamp are both in hand.

### `loadMoreEpisodes`

Unchanged. Load-more stays off during the early paint because `hasMorePages` is still `false`
until the sync answers (it is set from the sync outcome).

### Doc comment above `loadEpisodes`

Replace the first paragraph ("Publish the stored episode window and live items together, then drop
the spinner. Live items sit at the top … push every episode down after first paint.") with:

"Paint the stored episode window as soon as it is read, then sync and apply the result only when
it differs. Live items have nothing stored, so they arrive with the synced window and can push the
list down once. The full-list spinner shows only while there is nothing stored to paint. Rows wait
for `visitLastSeenAtMs` before their first paint so the unseen dots do not appear a frame late."

Keep the rest of the comment (direct sync rather than the queue; silent failure on open).

## Must stay true

- Zero stored rows: same as today (spinner until sync, then rows, empty state, or error).
- Pull-to-refresh: same as today (refresh control spinner, rows replaced after sync, errors shown).
- Offline Mode with stored rows: stored rows paint right away; the sync's offline rejection stays
  silent on open (existing branch).
- A sort change during a slow sync: the newer load wins; the older one writes nothing.
- Unseen dots, queue markers, download state, and row actions are unchanged (R23).
- Gone and remapped outcomes end in the same final state as today; stored rows may show briefly
  before that.

## Files

apps/mobile/src/screens/podcast/sections/PodcastEpisodesSection.tsx

## Tests

No new unit test. The change is React state sequencing inside one component, and the mobile unit
tier has no component renderer; extracting the flow into a helper only to test it would be a
one-caller abstraction. `shouldReplaceCachedValue` is an existing helper.

Maestro: `apps/mobile/e2e/podcast-episode.yaml` must keep passing unchanged. It asserts
`podcast-episode-row-0` and waits on `podcast-detail-episode-list`, which now appear sooner on a
repeat visit. Do not add a "no spinner" assertion: whether the sync beats the assertion is timing,
and that flow would flake.

## Release scratchpad

```markdown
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
```
