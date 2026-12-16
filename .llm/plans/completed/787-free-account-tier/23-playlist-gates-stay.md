**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R77

## Runs after

none

## Files

apps/api/src/test/playlist.test.ts

## Tests

Update `apps/api/src/test/playlist.test.ts` if it already drives these routes with a mocked account. If it does not, add the expired-session cases in the playlist test file that already posts create, update, and item add. No controller edits. No Playwright spec or Maestro flow.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change `skipMembershipStatus` or `apiKeyAccess`.

Membership stays (`false`):

- `PlaylistController.createPlaylist`
- `PlaylistController.updatePlaylist`
- Add handlers in `playlistResourceItem.ts`, `playlistResourceClip.ts`, `playlistResourceItemAddByRSS.ts`, and `playlistResourceItemSoundbite.ts` (`add*First`, `add*Last`, `add*Between`). Each already uses `skipMembershipStatus: false`.

Available without a valid membership (`true`):

- `PlaylistController.deletePlaylist`
- `PlaylistController.toggleLike`. This handler calls `getOrCreateDefaultLikesPlaylist`. That create stays on this route. Do not move it behind a membership check.
- `PlaylistController.getLikesMembership` and the other playlist reads (`getAllLikesPrivate`, public and private lists, `getPlaylistById`)
- Remove handlers in the four resource files (`remove*FromPlaylist`)

## Tests

Using the expired-account mock pattern from `account-follows-notifications.test.ts` (`membership_expires_at` in the past, expect `code` `membership_expired`):

- Create, update, and one add route: `403` `membership_expired`, service not called.
- Delete, toggle like, and one remove route: the status the member case already expects, service called.

If `playlist.test.ts` has no member success case for a route, copy the request shape from a sibling route in that file rather than inventing a body. Do not edit the controllers to make a test pass.
