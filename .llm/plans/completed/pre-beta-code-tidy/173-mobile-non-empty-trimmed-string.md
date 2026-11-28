**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Mobile non-empty trimmed string

Three mobile helpers trim a string and return null when it is missing or blank. That is `toNonEmptyTrimmedString` from `@podverse/helpers/guards`. A duration field that stringifies a number is a different contract and stays inline.

## Rows

R49, R50, R51

## Runs after

none

## Files

- apps/mobile/src/lib/rows/homeRowMappers.test.ts
- apps/mobile/src/lib/rows/homeRowMappers.ts
- apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.test.ts
- apps/mobile/src/screens/home/addByRss/addByRssRemoteItems.ts
- apps/mobile/src/screens/home/homeFeedData.test.ts
- apps/mobile/src/screens/home/homeFeedData.ts

## Tests

Add the cases below before deleting the local helpers. Do not change existing assertions.

`homeRowMappers.test.ts`, in `describe` for `clipToHomeRow`, next to `maps a clip whose source item is missing`. Call `clipToHomeRow` with no `item`:

- `{ id_text: 'clip-pad', title: '  Padded  ' }` has `title` `Padded`
- `{ id_text: 'clip-blank', title: '   ' }` has `title` `clip-blank`

In `describe('playlistResourceToHomeRow')`, copy the fixture from `maps add-by-RSS resources from resource data` (`buildPlaylistResource` with `add_by_rss_hash_id: 'rss-1'`, `duration: 77`, `id: 4`, `item: null`, `item_id: null`). Change only `pub_date`:

- `pub_date: '  2026-04-01T00:00:00.000Z  '` → `updatedAt` is `2026-04-01T00:00:00.000Z` and `duration` is still `'77'`
- `pub_date: '   '` → `updatedAt` is null and `duration` is still `'77'`

Leave the existing test that expects `duration` `'77'` and `pub_date` `'2026-04-01T00:00:00.000Z'` as it is. Do not add a numeric `pub_date`. The string cases are the ones the existing fixture uses.

`addByRssRemoteItems.test.ts`, in `keeps a channel reference title for the remote feed screen and drops an item title`. `remoteFeedDetailParamsForRef` is already imported. Add:

- `channelRef({ title: '  Remote Show  ', feedUrl: '  https://remote.example/feed.xml  ' })` equals `{ feedUrl: 'https://remote.example/feed.xml', title: 'Remote Show' }`
- `channelRef({ title: '   ' })` equals `{ feedUrl: 'https://remote.example/feed.xml' }` with no `title` property

Leave the existing `feedUrl: '  '` case that expects `null`.

`homeFeedData.test.ts`, in `describe('withChannelTitleFallback')`. The row shape is `{ id, imageUrl, subtitle, title }`. Add:

- subtitle `'  padded  '` and channel title `'Follow Show'` stays `'  padded  '`
- subtitle `null` and channel title `'  Follow Show  '` becomes `'Follow Show'`
- subtitle `null` and channel title `'   '` stays `null`
- subtitle `''` and channel title `'Follow Show'` becomes `'Follow Show'`

`packages/helpers/src/lib/guards.test.ts` already expects `toNonEmptyTrimmedString(' value ')` to be `'value'` and `toNonEmptyTrimmedString('   ')` to be null. Do not edit that file.

No API integration test. No Playwright spec. No Maestro flow.

## Release scratchpad

none

## Issue

none

## Change

Import `toNonEmptyTrimmedString` from `@podverse/helpers/guards` in each source file. `homeRowMappers.ts` and `homeFeedData.ts` already import `getNonEmptyTrimmedStringProperty` and `isObjectLike` from that module. Add the name to that value import. `addByRssRemoteItems.ts` has no guards import yet. Add one.

`nonEmptyTitle` in `homeRowMappers.ts` takes `string | null | undefined`, trims, and returns null when the result is empty. Delete it. Call `toNonEmptyTrimmedString` at each of its call sites: `snapshotEpisodeAndShow` and the three `title` / `channelTitle` / `itemTitle` reads in `clipToHomeRow`.

In `playlistResourceToHomeRow` and `queueResourceToHomeRow`, the add-by-RSS `updatedAt` line is:

```typescript
typeof pubDateRaw === 'string' && pubDateRaw.trim().length > 0 ? pubDateRaw.trim() : null
```

Replace that expression with `toNonEmptyTrimmedString(pubDateRaw)`. A non-string, including a number, stays null. A blank string stays null. A padded string is trimmed.

Leave both `duration` ternaries. A number becomes `String(durationRaw)`. A string is trimmed only in the string branch. `toNonEmptyTrimmedString` would turn the number `77` into null, and the existing test expects `'77'`.

Delete `trimmedOrNull` in `addByRssRemoteItems.ts`. Call `toNonEmptyTrimmedString` at every site that called it, including `withFallback`, `itemSubtitle`, `remoteFeedDetailParamsForRef`, and the row builders. `withFallback` stays `toNonEmptyTrimmedString(preferred) ?? toNonEmptyTrimmedString(fallback)`.

In `withChannelTitleFallback` in `homeFeedData.ts`, keep the early return that checks `row.subtitle`. Do not trim a subtitle that is already non-empty after trim. Replace only the channel-title block:

```typescript
const trimmed = toNonEmptyTrimmedString(channelTitle);
if (trimmed === null) {
  return row;
}
return { ...row, subtitle: trimmed };
```

Leave `readUpdatedAt`. A numeric timestamp stays a number, and a string is returned only when `Date.parse` accepts it.

Do not edit `apps/mobile/src/lib/boost/runMobileManualBoost.ts`. Its `definedTrimmed` returns `undefined` for a blank string. Do not edit `apps/mobile/src/screens/episode/EpisodePlayChrome.tsx` or `apps/mobile/src/screens/track/TrackDetailScreen.tsx`. Their progress labels do not parse a fallback duration the same way.
