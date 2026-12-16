**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R31, R37

## Runs after

21, 42, 50

## Files

apps/web/src/lib/queue/queueHistoryMembershipBanner.ts
apps/web/src/lib/queue/queueHistoryMembershipBanner.test.ts
apps/web/src/components/Queue/QueueHistoryMembershipBanner.tsx
apps/web/src/components/Queue/QueueHistoryMembershipBanner.module.scss
apps/web/src/app/queues/QueuesPageListHeader.tsx
apps/web/src/app/history/HistoryPageListHeader.tsx
apps/web/src/components/List/Queues/ListQueueResources.tsx
apps/web/src/app/history/HistoryPageList.tsx
apps/web/src/components/List/Queues/ListHistoryResources.tsx
apps/web/src/components/List/Queues/ListQueueResourceRow.tsx
apps/web/src/components/List/Podcasts/Episodes/ListEpisodeRow.tsx
apps/web/src/components/List/Music/Albums/Tracks/ListTrackRow.tsx
apps/web/src/components/List/Clips/ListClipRow.tsx
apps/web/src/components/List/ItemSoundbites/ListItemSoundbiteRow.tsx
apps/web/e2e/queue-history-lapsed.spec.ts

## Tests

Add `queueHistoryMembershipBanner.test.ts` for the cases under **When the banner shows**. Add `apps/web/e2e/queue-history-lapsed.spec.ts` for the banner and for history remove. No API integration test. No Maestro flow. Do not edit `queues-history-layout.spec.ts`, `queues-empty.spec.ts`, or `history-empty.spec.ts`. Those stay the signed-out login fill and the member empty message.

## Release scratchpad

## Queue and history stay open on the website after membership ends

- Surfaces: web
- Change: A signed-in account without a valid membership still opens queue and history, sees a warning banner at the top of both pages, and can play or remove rows the server already has. Dragging to reorder opens the membership dialog and leaves the list where it was. Signed out still sees the login fill. The sentence on the banner is filled by a later plan.
- Who notices: a signed-in person whose Trial or Premium has ended, when they open queue or history on the website.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Pages that already exist

`/queues` and `/history` load private rows when the session is valid. `showLoginMessage` is true only when `loggedInAccount` is missing. A free account is signed in, so they already reach the lists, including an empty list. Leave that. Do not replace `instructions.login_for_queues` or `instructions.login_for_history`. Do not hide the nav links to `/queues` and `/history`.

There is no second queue list in the player. The banner lives on these two pages only.

## Banner

Add `showQueueHistoryMembershipBanner` in `apps/web/src/lib/queue/queueHistoryMembershipBanner.ts`:

```ts
export function showQueueHistoryMembershipBanner(input: {
  isSignedIn: boolean;
  queueSyncAllowed: boolean;
}): boolean
```

True only when `isSignedIn` is true and `queueSyncAllowed` is false. False when signed out. False when `queue_history_sync` is allowed.

`queue_history_sync` stays `membership` (plan 10). `isSignedIn` is `loggedInAccount !== null`. `queueSyncAllowed` is `evaluateFeature('queue_history_sync').allowed` from `useMembershipGate`. Web has no separate tier-loading flag. The account on `useAccount` is the snapshot.

Add `QueueHistoryMembershipBanner` in `apps/web/src/components/Queue/QueueHistoryMembershipBanner.tsx`. It is not `MembershipExpiredBanner`. Do not edit that file. Do not edit `MembershipExpirationToast`. Do not put this banner in the site header.

The component takes `testID`. It renders `@podverse/ui` `Banner` with `variant="warning"` and `role="status"`. The message is `useTranslations('features.queue')('membership_banner')`. No `action`. No dismiss. No "More info". No link. Do not write the English sentence, and do not edit a string catalog. Area J adds `features.queue.membership_banner`. Until that key exists, the node shows the key. That is the placeholder this plan ships.

Wrap the banner in a div with `data-testid={testID}` and `margin-bottom: var(--spacing-chip-content)` from `QueueHistoryMembershipBanner.module.scss`. That is the same gap `listHeaderBottom` uses under the chips. Do not add a spacing token. Do not use the danger variant.

Render it in `QueuesPageListHeader` and `HistoryPageListHeader`, above `ListHeader`, including the branch that returns `ListHeader` with no chips. One component, two test ids: `queue-membership-banner` and `history-membership-banner`. The header still renders when the list is the login fill. The banner stays hidden then, because the visitor is signed out.

## Play and remove

Playing a row stays. Do not call `blockUnlessFeature` from a play handler. `onPlayAndRemove` stays a play of a stored row plus that row's remove. Do not put the dialog on that tap.

Queue remove stays the edit-mode menu item `features.queue.remove_from_queue`, with the existing success toast `features.queue.removed_from_queue` and the error toast `features.queue.remove_error`. Do not call `blockUnlessFeature` before a delete. Plan 21 leaves the delete routes available.

History has no remove control. Add one. `HistoryPageList` passes `onRemoved(id)` into `ListHistoryResources`. That callback drops the id from `queueResources` with `setQueueResources`. `ListHistoryResources` passes `showHistoryRemove` and `removeFromQueue={() => onRemoved(queueResource.id)}` into `ListQueueResourceRow`. Default `showHistoryRemove` to false. The queue page does not pass it.

`showHistoryRemove` adds one danger menu item on the non-edit menu. Label `tFeatures('history.remove_from_history')`. Do not edit the catalog. Area J adds that key with the English `Remove from History`, the same shape as `features.queue.remove_from_queue` (`Remove from Queue`). Do not show the queue success toast for this item. On failure, `showToast` with `features.queue.remove_error`. On success, call `removeFromQueue` and show no toast.

The click uses the delete the edit-mode remove already uses for that row type:

- Episode: `reqQueueResourceItemDelete`
- Track: `reqQueueResourceItemDelete`
- Clip: `reqQueueResourceClipDelete`
- Soundbite: `reqQueueResourceItemSoundbiteDelete`
- Add by RSS, in `ListQueueResourceRow`: `reqQueueResourceItemAddByRSSDelete` with the queue from `getQueueForMedium`, the same queue the row's add actions use. Leave the edit-mode remove on `activeQueue`.

Do not set `isEditModeQueue` on history. That would show drag handles and hide play. Do not add reorder to history.

Put the item on the non-edit menu in `ListEpisodeRow`, `ListTrackRow`, `ListClipRow`, and `ListItemSoundbiteRow`, next to the existing `isEditModeQueue` remove push. Pass `showHistoryRemove` through `ListQueueResourceRow` into those four rows, and add the same item to the Add by RSS non-edit menu in `ListQueueResourceRow`. Episode lists that are not history leave the prop unset.

## Reorder

`handleDragEnd` in `ListQueueResources` posts the add routes (`addNext`, `addLast`, `addBetween`, and the clip, soundbite, and Add by RSS twins). Those routes stay membership (plan 21), even when the row is already in the queue.

At the start of `handleDragEnd`, call `blockUnlessFeature('queue_history_sync')` from `useMembershipGate` (plan 50). When it returns true, return before `Array.from` and before `setResources`. The dialog is the one plan 50 opens. Do not move the row. When it returns false, keep today's reorder, including the `tryHandleMembershipGateError` catch.

## Playwright

`queue-history-lapsed.spec.ts`. Copy `login` from `settings-developer.spec.ts`. Do not paste a password into a new line. `loginE2eUser` from `e2e/helpers/customThemes.ts` is the member. `capturePageLoad` from `e2e/helpers/stepScreenshots.ts`. When the step checks the banner, pass that element as `scrollToElement`.

- Signed out, `/queues` and `/history`: the login sentence `Log in to use this feature.` is visible. `queue-membership-banner` and `history-membership-banner` have count 0.
- `e2e-api-keys-expired@example.com`, `/queues`: `queue-membership-banner` is visible and its `role` is `status`. Do not assert the banner's sentence. The header renders it above `ListHeader`, which is the placement.
- Same account, `/history`: `history-membership-banner` is visible and its `role` is `status`. Do not assert the sentence.
- `loginE2eUser`, `/queues` and `/history`: both banner test ids have count 0.
- History remove, member: `loginE2eUser`. POST `E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT` onto history for `E2E_PODCAST_QUEUE_ID_TEXT` (`e2e/helpers/seedConstants.ts`), with `withCookieWriteIntent`, the same way `media-player-livestream-queue-restore.spec.ts` posts to that queue. Open `/history`. On the row for that episode, open `More Options` and choose `Remove from History`. The DELETE returns 200, the membership dialog does not open, and the row is gone. That accessible name is the English area J adds for `features.history.remove_from_history`. Do not add a second remove label.

`e2e-api-keys-none@example.com` uses the same banner rule as the expired account (`queue_history_sync` denied). One expired visit covers the banner. Do not add a second banner test for the never-member account.

## Out of this plan

Do not edit `useQueueAddWithGate.ts`. That pre-check is the next plan. Do not edit `modalForMembership403.tsx`, `SubscribeButton.tsx`, Add by RSS utils, playback hooks, mobile files, or string catalogs. Do not choose the banner sentence.
