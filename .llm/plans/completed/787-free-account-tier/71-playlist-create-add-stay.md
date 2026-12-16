**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R48

## Runs after

10, 70

## Files

apps/mobile/src/screens/library/playlistWriteAccess.ts
apps/mobile/src/screens/library/playlistWriteAccess.test.ts
apps/mobile/src/screens/library/useAddToPlaylist.tsx
apps/mobile/src/screens/library/LibraryPlaylistsScreen.tsx
apps/mobile/src/screens/library/PlaylistFormScreen.tsx

## Tests

Add `apps/mobile/src/screens/library/playlistWriteAccess.test.ts` for the cases under **What a press does**. No API integration test, Playwright spec, or Maestro flow. Do not render the screens.

## Release scratchpad

## Playlist create and add still ask for a membership

- Surfaces: mobile
- Change: Creating a playlist, editing one, and adding an item stop on tap when the signed-in account has no valid membership, before the request. Removing an item and deleting a playlist stay available. There is no like control on the phone.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap create or add on a playlist.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## No playlist key

There is no playlist key in `FEATURE_REQUIRED_TIER`. Do not add one. Do not edit `accessTier.ts`. Do not call `evaluateFeature('add_by_rss_add')` for a playlist write. That key stays the Add by RSS server path.

`PlaylistDetailScreen.tsx` is plan 43. Do not edit it. Edit and reorder on that screen stay there. Swipe remove on that screen stays there. There is no add-to-playlist control on that screen.

`FullPlayerActionRow` keeps `gate="signed-in"` on `full-player-add-to-playlist`. Do not edit that file. Opening the sheet is sign-in. Add and create inside the sheet are the membership checks below. A free account can open the sheet, see the list, and remove an item.

There is no playlist like control under `apps/mobile/src`. Do not add one.

Plan 70 owns the dialog text and which screen the confirm button opens. This plan only calls `openGate` with a reason.

## What a press does

Add `playlistWriteAccess` in `apps/mobile/src/screens/library/playlistWriteAccess.ts`.

```ts
export type PlaylistWrite = 'create' | 'edit' | 'add' | 'remove' | 'delete';

export function playlistWriteAccess(input: {
  write: PlaylistWrite;
  isSignedIn: boolean;
  isTierKnown: boolean;
  hasValidMembership: boolean;
}): 'run' | 'login' | 'wait' | 'membership'
```

- `remove` or `delete`: `run`. Do not read the other fields.
- Any other write, not signed in: `login`.
- Any other write, signed in, `isTierKnown` false: `wait`.
- `create`, `edit`, or `add`, signed in, tier known, `hasValidMembership` true: `run`.
- `create`, `edit`, or `add`, signed in, tier known, `hasValidMembership` false: `membership`.

`hasValidMembership` is `useMembership().isMember`. `isTierKnown` is `useAccessTier().isTierKnown`.

On `login`, `openGate('needs_account')` and return. On `membership`, `openGate(membership.isExpired ? 'membership_expired' : 'needs_membership')` and return. On `wait`, do the write that the screen already does, and keep `handleGateError` on the catch. On `run`, do that write.

## Call sites

`LibraryPlaylistsScreen` `handleCreatePress`: call the function with `'create'` before `navigation.navigate` to `PlaylistCreate`. The header button stays hidden unless `status === 'authenticated'`. Remove the `add_by_rss_add` check. Drop `evaluateFeature` if nothing else in the file reads it.

`useAddToPlaylist` `handleCreatePlaylist`: call the function with `'create'` in place of the signed-out check plus the `add_by_rss_add` check. `login` and `membership` return before `closeSheet` and before navigate. `wait` and `run` keep today's navigate.

`useAddToPlaylist` `togglePlaylist`: when the item is already in the playlist (`contained`), call the function with `'remove'` and continue the remove. When it is not, call it with `'add'` before `addResourceToPlaylist`. Keep `handleGateError` on the catch for both.

`PlaylistFormScreen` `handleSubmit`: after the `canSubmit` return, call `'edit'` when `editPlaylistId !== null` and `'create'` otherwise, before `setIsSubmitting`. `login` and `membership` return. `wait` and `run` keep the `edit` and `create` requests and `handleGateError`.

`PlaylistFormScreen` `handleDelete`: do not call the function. Keep the delete request and `handleGateError`.

The signed-out form fill (`playlist-form-auth-required`) stays. Viewing the library list stays. Do not gate `handlePlaylistPress`.

## Tests

- `remove` and `delete` return `run` for signed out, tier unknown, and no valid membership.
- `create`, `edit`, and `add`, not signed in: `login`.
- Those three, signed in, tier unknown, `hasValidMembership` false: `wait`.
- Those three, signed in, tier known, `hasValidMembership` true: `run`.
- Those three, signed in, tier known, `hasValidMembership` false: `membership`.

## Out of this plan

Do not edit `PlaylistDetailScreen.tsx`, `useFeatureGate.ts`, `FullPlayerScreen.tsx`, `FullPlayerActionRow.tsx`, or string catalogs.
