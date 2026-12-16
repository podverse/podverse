**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R34

## Runs after

42

## Files

apps/mobile/src/components/player/FullPlayerActionRow.tsx

## Tests

No new test. No API integration test, Playwright spec, or Maestro flow. `player-screen` already opens the queue for a member. A member is signed in, so this prop still lets that flow through. Do not add a lapsed-account device flow.

## Release scratchpad

## The player queue icon opens for a free account

- Surfaces: mobile
- Change: The queue icon on the full player opens the queue for any signed-in account. Mark as played on that screen still asks for a membership. Signed out, the icon still asks the person to sign in.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap the queue icon on the full player.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## One prop

`FullPlayerActionRow` gates `testID` `full-player-queue` with `gate="queue_history_sync"`. Change that prop to `gate="signed-in"`.

`useHeaderBarGate('signed-in')` already opens `needs_account` when `status` is not `authenticated`, and it lets the press through when it is. Do not edit `useFeatureGate.ts`. A free account is authenticated, so the press calls `onOpenQueue`. A signed-out press still opens the login dialog.

Leave these props as they are:

- `full-player-create-clip` stays `gate="clip_authoring"`.
- `full-player-add-to-playlist` stays `gate="signed-in"`.

Do not edit `FullPlayerScreen.tsx`. `handleMarkAsPlayed` keeps `evaluateFeature('queue_history_sync')` and `openGate`. That is mark as played. The queue icon is not that check.

Do not edit `LibraryQueueScreen.tsx` or the banner. Plan 42 already opens My Library's queue and history for a free account. This icon is the player path into that screen.

## Out of this plan

Do not edit string catalogs, `PlaylistDetailScreen.tsx`, or Add by RSS files.
