**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Add by RSS artist album guid

`buildAddByRssArtistAlbums` trims and lowercases a guid, then returns null when the result is empty. That is `normalizeAddByRSSGuid` after plan 61. The listing lookup still lowercases without trimming. Leave that line.

## Rows

R49, R50, R51

## Runs after

61

## Files

- apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.test.ts
- apps/mobile/src/screens/home/addByRss/addByRssArtistAlbums.ts

## Tests

Add these two cases to `describe('buildAddByRssArtistAlbums')` in `addByRssArtistAlbums.test.ts` before editing the implementation. Use the existing `storedFeed`, `listing`, `artist`, and `describeAlbums` helpers. Do not change the existing cases. `finds a stored album by guid when the listing names another URL` still passes exact `album-guid` on both sides.

A stored album with `podcastGuid: '  AbC-Def  '`, feed URL `https://cdn.example.com/moved.xml`, and a listing `{ feedGuid: 'abc-def', feedUrl: 'https://example.com/old.xml' }` is `['rss:https://cdn.example.com/moved.xml']`.

The same stored guid with listing `feedGuid: ' abc-def '` (spaces kept) and that other URL is `[]`. The listing key is lowercased and not trimmed, so the spaces stay and the map misses.

No API integration test. No Playwright spec. No Maestro flow. Plan 61's `packages/helpers/src/lib/addByRSS/guid.test.ts` already locks the helper. Do not edit that file.

## Release scratchpad

none

## Issue

none

## Change

Plan 61 exports `normalizeAddByRSSGuid` from `@podverse/helpers`. Import it from that barrel:

```typescript
import { normalizeAddByRSSGuid } from '@podverse/helpers';
```

Put that import with the other package value imports at the top of `addByRssArtistAlbums.ts`. Keep `isAlbumMediumId` from `@podverse/helpers/medium` and `canonicalAddByRSSFeedUrl` from `@podverse/helpers-validation/client`.

Delete the private `normalizeGuid`. Call `normalizeAddByRSSGuid` at the two sites that call it today:

- `createStoredFeedLookup`, `normalizeGuid(entry.podcastGuid)` when filling `byGuid`
- `buildAddByRssArtistAlbums`, `normalizeGuid(artist.podcastGuid)` before the publisher-guid filter

For `string | null` the helper returns the same value: trim, lowercase, and null when the result is empty. Its `typeof` check also returns null for a non-string. These two call sites only pass `string | null`.

Leave this line in `createStoredFeedLookup` as `listing.feedGuid.toLowerCase()`:

```typescript
return byGuid.get(listing.feedGuid.toLowerCase()) ?? null;
```

Do not trim that listing guid. Do not pass it through `normalizeAddByRSSGuid`.

Leave `comparableFeedUrl`, `publisherGuids.includes(artistGuid)`, and `isAlbumMedium` as they are. `publisherGuids` are already normalized by the stored-feed reader. This function only normalizes the artist guid it compares them to.

Do not edit `apps/mobile/src/lib/addByRss/addByRssArtistIndex.ts`. Its `normalizeGuid` returns `''` for an empty guid. Do not edit `apps/mobile/src/lib/addByRss/publisherRefs.ts`. Plan 61 owns that file.
