**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R16, R24, R25

## Runs after

30

## Files

packages/orm/src/services/playlist/playlist.ts
apps/api/src/test/directory-filter-playlist-index.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-playlist-index.integration.test.ts`, same app harness as `apps/api/src/test/playlist-public-recent.integration.test.ts`. No new route. No Meilisearch process.

- `loadDirectoryFilterSync` on a Public playlist with a non-empty title returns an upsert on `directory-playlists`. The same row with Unlisted, Private, or a blank title returns a delete. `mediumId` is present only when `medium_id` is not null.
- Set the fake bridge after `startTestApp`. Startup registers the real bridge and would replace one set earlier. With that bridge (`apply` returns `ok`): `PlaylistService.create` of a Public playlist flushes one `sync` note with `wait: false`. Create of a Private playlist flushes nothing. `update` from Public to Unlisted flushes one note with `wait: true`. `update` that stays Private flushes nothing. `delete` of a Public playlist flushes `{ op: 'delete', wait: true }`. `updateLastUpdatedAndItemCount` flushes nothing.
- `setDirectoryFilterIndexBridge(null)` in `afterEach`.

No Playwright spec and no Maestro flow.

## Release scratchpad

none

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

Playlist save hooks. Plan 30 decides that only `SharableStatusEnum.Public` playlists with a non-empty title are documents, and that Unlisted is not in the browse list. This plan records a note after the save and flushes before the service method returns. It does not change `getManyPublic`, `getManyPublicForList`, or any other list method.

Import `noteDirectoryFilter` and `flushDirectoryFilterPending` from `@podverse/orm`. Do not import the engine package.

The default likes playlist is created Private. Noting every create would delete a document that was never written and, with `wait: true`, would wait up to 10 seconds. Skip the note when the row is not entering or leaving the index.

## Hooks

`PlaylistService.create`: after `_update` returns, if `sharable_status_id` is Public and `btrim(title)` is not empty, note `{ kind: 'playlist', id: saved.id_text, op: 'sync', wait: false }` and flush. Otherwise do not note.

`PlaylistService.update`: `playlist` is loaded before `_update`. Remember whether that row was indexed (Public and non-empty title). After the save, note and flush when either side was indexed:

- Saved row is indexed: `{ op: 'sync', wait: false }`.
- Previous row was indexed and the saved row is not: `{ op: 'sync', wait: true }`. The loader sees the new status and deletes.
- Neither side was indexed: do not note.

`PlaylistService.delete`: load the playlist first (the method already can see `playlist_id_text`). If it was indexed, after `_delete` returns note `{ kind: 'playlist', id: playlist_id_text, op: 'delete', wait: true }` and flush. If it was not indexed, do not note.

`updateLastUpdatedAndItemCount` changes the item count and `last_updated` only. Do not note it.

Flush once at the end of the method that noted, after the save has returned. Do not flush inside `_update`.

## List SQL

Area D adds `q` on the public playlist list in this file. Keep the three hooks above. Do not change the public-list queries in this plan.

## Do not

- Do not index Unlisted playlists.
- Do not note a likes-playlist create.
- Do not edit the engine client, workers, or list SQL.
