**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R19, R20, R21

## Runs after

none

## Files

- packages/orm/src/services/playlist/playlistListQueryHelpers.ts
- packages/orm/src/services/playlist/playlistListQueryHelpers.test.ts
- packages/orm/src/services/playlist/playlist.ts
- packages/orm/src/services/playlist/playlistTag.ts
- packages/orm/src/services/stats/popularity/statsPopularityPlaylist.ts

## Tests

Add `packages/orm/src/services/playlist/playlistListQueryHelpers.test.ts`. No API integration, Playwright, or Maestro. No database. The list queries stay in the service methods.

## Release scratchpad

none

## Issue

none

## What this is

Playlist public lists and playlist popularity top lists each carry the same tag fold and the same sort-direction table. Playlist tag writes parse a raw id with the same rules as those lists. The column allowlists and the raw id field names are not the same and stay in the services.

Put the shared functions in `packages/orm/src/services/playlist/playlistListQueryHelpers.ts`. `statsPopularityPlaylist.ts` already imports `publicPlaylistListSelect.js` from that folder. Do not put this in `packages/orm/src/lib` and do not export it from `packages/orm/src/index.ts`.

## Shared module

```typescript
import { normalizePlaylistTagName } from '@podverse/helpers';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function foldedPlaylistTagName(tagName: string | null): string | null {
  if (tagName === null) {
    return null;
  }
  const normalized = normalizePlaylistTagName(tagName);
  if (!normalized.ok) {
    return null;
  }
  return normalized.name;
}

export function playlistSortDirection(value: unknown, unsupportedMessage: string): 'ASC' | 'DESC' {
  if (value === 'ASC' || value === 'asc' || value === 1) {
    return 'ASC';
  }
  if (value === 'DESC' || value === 'desc' || value === -1) {
    return 'DESC';
  }
  if (isRecord(value)) {
    const direction = value.direction;
    if (direction === 'ASC' || direction === 'asc' || direction === 1) {
      return 'ASC';
    }
    if (direction === 'DESC' || direction === 'desc' || direction === -1) {
      return 'DESC';
    }
  }
  throw new Error(unsupportedMessage);
}

/** Non-negative integer, or a string of digits. `Number` is applied as written; no safe-integer check. */
export function playlistRawIntegerId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }
  return null;
}
```

`isRecord` stays private to this file. Do not import a shared `isRecord`. The services still have their own `isRecord` for the raw-id loops.

`playlistSortDirection` throws whatever string the caller passes. Do not pick one message for both lists.

`playlistRawIntegerId` accepts `0`, `'0'`, and `'01'` (`Number('01')` is `1`). It rejects `'-1'`, `' 12'`, `1.5`, `null`, and `undefined`. It does not use `Number.isSafeInteger`. Do not "correct" that. Other integer parsers in this package (archive `integerFrom`, `finiteInteger`, positive `integerField`) are different contracts. Do not point them here.

## Tests before switching call sites

One `it` per exported function. Use the default `normalizePlaylistTagName` length (`PLAYLIST_TAG_NAME_MAX_LENGTH` is 50). Do not mock it.

`foldedPlaylistTagName`:

- `null` returns `null`.
- `'  Rock '` returns `'rock'`.
- `''` and `'   '` return `null`.
- `'a'.repeat(50)` returns that string. `'a'.repeat(51)` returns `null`.

`playlistSortDirection`:

- `'ASC'`, `'asc'`, and `1` return `'ASC'`.
- `'DESC'`, `'desc'`, and `-1` return `'DESC'`.
- `{ direction: 'asc' }` returns `'ASC'`. `{ direction: -1 }` returns `'DESC'`.
- `'SIDEWAYS'`, `null`, and `['ASC']` throw `Error` whose message is the string passed in. Call once with `'Playlist list order is not supported'` and once with `'Playlist top order is not supported'`.

`playlistRawIntegerId`:

- `0` and `12` return themselves.
- `'0'` returns `0`. `'12'` returns `12`. `'01'` returns `1`.
- `''`, `'-1'`, `'12a'`, `' 12'`, `1.5`, `null`, and `undefined` return `null`.

## playlist.ts

Anchor: `foldedPlaylistTagName`, `sortDirection`, `integerId`, `applyPlaylistPageOrder`, `playlistIdsFromRaw`.

- Delete the local `foldedPlaylistTagName`. Import the shared one. The call `foldedPlaylistTagName(tagName)` in `getManyPublicForList` stays.
- Delete the local `sortDirection`. In `applyPlaylistPageOrder`, the only edit is the `addOrderBy` line:

```typescript
qb.addOrderBy(
  playlistPageOrderColumn(column),
  playlistSortDirection(direction, 'Playlist list order is not supported')
);
```

- In `playlistIdsFromRaw`, replace `integerId(row.id)` with `playlistRawIntegerId(row.id)`. Delete the local `integerId`.
- Remove `normalizePlaylistTagName` from the `@podverse/helpers` value import. It is only used by the deleted local function. Keep `getQueueMediumIdFromType`, `MediumEnum as MediumId`, and `SharableStatusEnum`.
- Keep the local `isRecord`. `playlistIdsFromRaw` still uses it.
- Do not edit `playlistPageOrderColumn`. Its allowlist stays `id`, `id_text`, and `last_updated`, prefixed `playlist.`, and its throw stays `'Playlist list order is not supported'`.
- Do not edit the `where` clauses, joins, `skip`, `take`, or the `row.id` field in `playlistIdsFromRaw`. The missing-id throws stay `'Playlist tag page did not return rows'` and `'Playlist tag page is missing a playlist id'`.

## statsPopularityPlaylist.ts

Anchor: `foldedPlaylistTagName`, `sortDirection`, `integerId`, `applyStatsPageOrder`, `statsPlaylistIdsFromRaw`.

- Delete the local `foldedPlaylistTagName`. Import the shared one. The call in `getManyPublic` stays.
- Delete the local `sortDirection`. In `applyStatsPageOrder`, the only edit is:

```typescript
qb.addOrderBy(
  statsPageOrderColumn(column),
  playlistSortDirection(direction, 'Playlist top order is not supported')
);
```

- In `statsPlaylistIdsFromRaw`, replace `integerId(row.playlist_id)` with `playlistRawIntegerId(row.playlist_id)`. The field stays `playlist_id`, not `id`. Delete the local `integerId`.
- Remove `normalizePlaylistTagName` from the `@podverse/helpers` value import. Keep `getQueueMediumIdFromType` and `SharableStatusEnum`.
- Keep the local `isRecord`.
- Do not edit `statsPageOrderColumn` or `statsCountColumn`. The stats allowlist stays `all_time_count`, `day_count`, `month_count`, `playlist_id`, and `week_count`, prefixed `stats.`. The unknown-column throw stays `'Playlist top order is not supported'`.
- Do not edit `where`, joins, or the missing-id throws. Those throws stay the playlist tag page strings already in `statsPlaylistIdsFromRaw`.

Import the helpers from `./playlistListQueryHelpers.js` in `playlist.ts`, and from `@orm/services/playlist/playlistListQueryHelpers.js` in `statsPopularityPlaylist.ts` (same style as its `publicPlaylistListSelect.js` import).

## playlistTag.ts

Anchor: `readId` (about line 151) and the call `readId(rows[0]?.id)` in `replaceForPlaylist`.

Replace that call with `playlistRawIntegerId(rows[0]?.id)`. Delete `readId`. Import from `./playlistListQueryHelpers.js`.

Do not edit `rowsOf`, `isRecord`, `readString`, the `INSERT` / `DELETE` SQL, or `normalizePlaylistTagName` / `normalizePlaylistTagList` in this file. Those still belong here.

## Leave these alone

- `playlistPageOrderColumn` and `statsPageOrderColumn` are not one function. Merging the allowlists would change which columns the lists accept.
- `playlistIdsFromRaw` and `statsPlaylistIdsFromRaw` are not one function. One reads `row.id`. The other reads `row.playlist_id`.
- Do not change a `find`, `QueryBuilder`, `where`, `order` object, or write in these files beyond the call replacements above.
