**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R9, R48

## Runs after

10

## Files

apps/mobile/src/screens/library/playlistDetailAccess.ts
apps/mobile/src/screens/library/playlistDetailAccess.test.ts
apps/mobile/src/screens/library/PlaylistDetailScreen.tsx

## Tests

Add `apps/mobile/src/screens/library/playlistDetailAccess.test.ts` for the cases under **What a press does**. No API integration test, Playwright spec, or Maestro flow.

## Release scratchpad

## Playlist follow works without a membership

- Surfaces: mobile
- Change: On a playlist page, follow works for a signed-in free account. Edit and reorder still ask for a membership. Removing an item from the playlist stays available.
- Who notices: a signed-in person whose Trial or Premium has ended, on a playlist they do not own, and on a playlist they own when they tap Edit or Reorder.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## This file only

`PlaylistDetailScreen.tsx` is the only playlist screen in this plan. Do not edit `useAddToPlaylist.tsx`, `LibraryPlaylistsScreen.tsx`, `useFeatureGate.ts`, or `FullPlayerScreen.tsx`. Area G owns those. There is no add-to-playlist control on this screen. Row queue actions go through `runQueueAction`, which plan 42 leaves gated on `queue_history_sync`.

Plan 10 adds `follow_playlist` at `account`. Call that exact key. Do not call `queue_history_sync` for follow.

## What a press does

Add `playlistDetailPressAccess` in `apps/mobile/src/screens/library/playlistDetailAccess.ts`.

```ts
export type PlaylistDetailPress = 'follow' | 'edit' | 'reorder';

export function playlistDetailPressAccess(input: {
  press: PlaylistDetailPress;
  isSignedIn: boolean;
  isTierKnown: boolean;
  followAllowed: boolean;
  hasValidMembership: boolean;
}): 'run' | 'login' | 'wait' | 'membership'
```

- `follow`, not signed in: `login`. The screen already hides the follow button unless `status === 'authenticated'`, and `handleFollowToggle` already calls `setShowAuthRequired(true)` when signed out. Keep both. `login` is that existing branch.
- Any press, signed in, `isTierKnown` false: `wait`. Do not open a dialog. Let the request run, and keep `handleGateError`.
- `follow`, signed in, tier known, `followAllowed` true: `run`.
- `follow`, signed in, tier known, `followAllowed` false: `membership`.
- `edit` or `reorder`, signed in, tier known, `hasValidMembership` true: `run`.
- `edit` or `reorder`, signed in, tier known, `hasValidMembership` false: `membership`.

`followAllowed` is `evaluateFeature('follow_playlist').allowed`. `hasValidMembership` is `useMembership().isMember`. On `membership`, `openGate` with `evaluateFeature('follow_playlist').reason` for follow, and with `membership.isExpired ? 'membership_expired' : 'needs_membership'` for edit and reorder. Do not use `queue_history_sync` for either.

Wire `handleFollowToggle`, `handleEditPress`, and `handleReorderTogglePress` through this function before the work they do today. `membership` returns without navigating and without `toggleReorder`. `wait` keeps today's body.

Swipe remove of a playlist item (`handleSwipeRemove`, `playlistRepository.delete*`) stays ungated. View stays ungated. Do not add a like control.

## Tests

- Follow, signed out: `login`.
- Follow, signed in, tier unknown: `wait`.
- Follow, signed in, tier known, `followAllowed` true, with and without `hasValidMembership`: `run`.
- Follow, signed in, tier known, `followAllowed` false: `membership`.
- Edit and reorder, signed in, tier known, `hasValidMembership` true: `run`.
- Edit and reorder, signed in, tier known, `hasValidMembership` false: `membership`.
- Edit and reorder, signed in, tier unknown: `wait`.

Do not render `PlaylistDetailScreen`.
