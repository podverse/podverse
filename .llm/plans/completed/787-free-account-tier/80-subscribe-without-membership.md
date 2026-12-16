**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R12, R16

## Runs after

10

## Files

apps/mobile/src/screens/podcast/subscribeSyncAccess.ts
apps/mobile/src/screens/podcast/subscribeSyncAccess.test.ts
apps/mobile/src/screens/podcast/PodcastDetailScreen.tsx
apps/mobile/src/screens/album/AlbumDetailScreen.tsx
apps/mobile/src/screens/artist/ArtistDetailScreen.tsx
apps/mobile/src/screens/player/FullPlayerScreen.tsx

## Tests

Add `apps/mobile/src/screens/podcast/subscribeSyncAccess.test.ts` for the cases under **What a subscribe press does**. No API integration test, Playwright spec, or Maestro flow. Do not render the four screens.

## Release scratchpad

## A free account can subscribe on the phone

- Surfaces: mobile
- Change: On a podcast, album, artist, and the full player, a signed-in account can subscribe and that follow syncs, with or without a valid membership. Signed out still subscribes only on the phone. Unsubscribe stays available in every state.
- Who notices: a signed-in person whose Trial or Premium has ended, when they subscribe to a podcast, album, or artist, including from the full player.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## One function for the four subscribe presses

Plan 10 sets `subscribe_sync` to `account`. Call that exact key. Do not call `queue_history_sync` for subscribe.

Add `subscribeSyncAccess` in `apps/mobile/src/screens/podcast/subscribeSyncAccess.ts`.

```ts
export function subscribeSyncAccess(input: {
  isSignedIn: boolean;
  isTierKnown: boolean;
  subscribeSyncAllowed: boolean;
}): 'local' | 'wait' | 'sync' | 'gate'
```

- Not signed in: `local`. Write the local row only. Do not call `openGate`. Do not call the follow route.
- Signed in, `isTierKnown` false: `wait`. Send the follow, then write the local row only after it sticks. A thrown denial goes through `handleGateError`. Do not call `openGate` before the request.
- Signed in, tier known, `subscribeSyncAllowed` true: `sync`. Same request as `wait`.
- Signed in, tier known, `subscribeSyncAllowed` false: `gate`. `openGate` with `evaluateFeature('subscribe_sync').reason`. Do not write a local row. Do not send the follow.

`subscribeSyncAllowed` is `evaluateFeature('subscribe_sync').allowed`. `isSignedIn` is the screen's existing signed-in check (`isSignedIn` on podcast, album, and artist; `status === 'authenticated'` on the full player). `isTierKnown` comes from `useAccessTier`.

`PodcastDetailScreen` today evaluates `subscribe_sync` whenever `isSignedIn` is true, including while the account snapshot is still null. That window reads as signed out. Use `wait` there, the same as album, artist, and the full player already do when the tier is unknown.

`local`, `wait`, and `sync` keep the push prompt those handlers already run for a signed-in account (`askIfNeeded` / `applyAfterFollow`). `local` does not ask. `gate` does not ask.

## Unsubscribe stays open

R16. The unsubscribe branch on each of the four handlers stays as it is. It does not call `subscribeSyncAccess`. It does not call `evaluateFeature`. It does not call `openGate`.

That includes `PodcastDetailScreen` and `FullPlayerScreen` `subscriptionsRepository.unsubscribe`, `AlbumDetailScreen` the same, and `ArtistDetailScreen` `unsubscribeArtist` with its existing confirm. A server error on unsubscribe still sets the existing notice and still clears the local row.

## What each screen edits

Only the subscribe half of the existing toggle:

- `PodcastDetailScreen` `handleSubscriptionToggle`, the block that starts at `evaluateFeature('subscribe_sync')`.
- `AlbumDetailScreen` `handleSubscriptionToggle`, the block gated by `isSignedIn && isTierKnown`.
- `ArtistDetailScreen` `handleSubscriptionToggle`, the same block.
- `FullPlayerScreen` `handleToggleSubscription`, the block gated by `status === 'authenticated' && isTierKnown`.

Rewrite the comment above `handleSubscriptionToggle` in `PodcastDetailScreen` so it matches the function. Signed out, the local write is the subscription. Signed in, the follow goes to the server first and the local row is written only after it sticks. A denial leaves nothing local. Unsubscribing is never gated. Do not mention a plan or a row. Do not say a valid membership is required to subscribe.

`FullPlayerScreen` `handleMarkAsPlayed` stays the `queue_history_sync` check. Do not edit that callback. Do not edit `FullPlayerActionRow.tsx` in this plan.

## Tests

- Signed out: `local`, whether or not `isTierKnown` and `subscribeSyncAllowed` are true.
- Signed in, tier unknown: `wait`, whether or not `subscribeSyncAllowed` is true.
- Signed in, tier known, `subscribeSyncAllowed` true: `sync`.
- Signed in, tier known, `subscribeSyncAllowed` false: `gate`.

## Out of this plan

Do not edit `useFeatureGate.ts`, `PlaylistDetailScreen.tsx`, `PersonDetailScreen.tsx`, `completeMobilePasswordLogin.ts`, Add by RSS repositories, or string catalogs. Do not add a follow key. Person follow is plan 81. The sign-in offer is plan 85.
