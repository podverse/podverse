**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R24, R25, R26, R27, R30, R34, R35, R36

## Runs after

10, 41

## Files

apps/mobile/src/lib/queue/queueHistoryMembershipBanner.ts
apps/mobile/src/lib/queue/queueHistoryMembershipBanner.test.ts
apps/mobile/src/components/feedback/QueueHistoryMembershipBanner.tsx
apps/mobile/src/screens/library/LibraryQueueScreen.tsx
apps/mobile/src/screens/library/LibraryHistoryScreen.tsx

## Tests

Add `apps/mobile/src/lib/queue/queueHistoryMembershipBanner.test.ts` for the cases under **When the banner shows**. No API integration test, Playwright spec, or Maestro flow. `queue-screen` already proves the queue screen mounts for a member. Do not add a lapsed-account device flow. Copy and the renew dialog are not what a device flow should own.

## Release scratchpad

## Queue and history stay open after membership ends

- Surfaces: mobile
- Change: A signed-in free account can open queue and history, see a banner at the top, and play or remove rows the server already has. Adding, reordering, and mark as played still ask for a membership. The sentence on the banner is filled by a later plan.
- Who notices: a signed-in person whose Trial or Premium has ended, when they open queue or history.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Screens that already exist

`LibraryQueueScreen` (`testID` `library-queue-screen`) and `LibraryHistoryScreen` (`testID` `library-history-screen`) show a login fill only when `status !== 'authenticated'` (`AuthAwareLoadState`, `showAuthRequired`). A free account is authenticated, so they already reach the lists. Leave that. Do not replace the login fill for a signed-out person.

`PlayerQueueScreen` renders `QueueScreenBody` from `LibraryQueueScreen`. A banner in that body shows on the player card too. Do not edit `PlayerQueueScreen.tsx`.

My Library links `library-nav-queue` and `library-nav-history` are not gated. Leave `apps/mobile/src/navigation/index.tsx`.

Queue hydrate stays. Reads are what fill these lists. Do not edit `apps/mobile/src/sync/`.

## Banner

Add `showQueueHistoryMembershipBanner` in `apps/mobile/src/lib/queue/queueHistoryMembershipBanner.ts`:

```ts
export function showQueueHistoryMembershipBanner(input: {
  isSignedIn: boolean;
  isTierKnown: boolean;
  queueSyncAllowed: boolean;
}): boolean
```

True only when `isSignedIn` and `isTierKnown` and `queueSyncAllowed` is false. False while the account snapshot is null, false when signed out, false when `queue_history_sync` is allowed.

Add `QueueHistoryMembershipBanner` in `apps/mobile/src/components/feedback/QueueHistoryMembershipBanner.tsx`. It is not `MembershipExpiredBanner`. Do not edit that file. Do not put this banner in the bottom chrome.

The component takes `testID`. It renders one text node, `accessibilityRole="text"`, whose string is `t('features.queue.membership_banner')`. No button. No dismiss. No "More info". Do not write the English sentence, and do not edit a string catalog. Area J adds the key. Until that key exists, the node shows the key. That is the placeholder this plan ships.

Colors: the warning fill, border, and text tokens `WarningBanner` already uses (`tokens.background.warning`, `tokens.border.warning`, `tokens.text.warning`). Do not use the danger tokens. Padding is `tokens.spacing.md`. Put it in the list header, above the medium chips, so it stays when the list is empty.

- Queue: at the top of `listHeader` in `LibraryQueueScreen`, above the chips (the `View` with `styles.headerSection` that contains `library-queue-medium-chips`). `testID` `library-queue-membership-banner`.
- History: at the top of `listHeader` in `LibraryHistoryScreen`, above the chips (the `View` with `styles.headerSection` that contains `library-history-medium-chips`). `testID` `library-history-membership-banner`.

One component, two testIDs. Render it only when `showQueueHistoryMembershipBanner` is true. `isSignedIn` is `status === 'authenticated'`. `queueSyncAllowed` is `canUse('queue_history_sync')`.

## Play and remove

Playing a row the server already has stays. Queue tap already calls `playQueueResourceFromQueue`. History's `handlePlayPress` uses that only for an Add by RSS row, and `runPlayAction` for the rest. Change every playable history row to `playQueueResourceFromQueue(resource)` so plan 41 treats it as a stored row. Pause and resume of the row that is already playing stay as they are.

Queue swipe remove (`handleSwipeRemove`, `queueRepository.removeItem` / `removeClip` / `removeSoundbite` / `removeAddByRss`) is not gated. Leave it. The failure notice stays `features.queue.remove_error`.

History has no remove control. Add the same swipe as the queue, `SwipeActionRow`, on `HistoryFeedRow`. Call the same `queueRepository` remove methods with `historyQueueIdTextRef` and the resource. Do not check `queue_history_sync` before the remove. Failure uses `features.queue.remove_error`. No new success string. The swipe label is `t('features.history.remove_from_history')`. Do not edit the catalog. Area J adds that key with the English `Remove from History`, title case, the same shape as `features.queue.remove_from_queue` (`Remove from Queue`).

Do not add reorder to history. History has no reorder today.

## Add, reorder, and mark as played

`useHomeRowPlayback` `runQueueAction` and `runMarkAsPlayedAction` already call `useQueueHistoryGate` (`useFeatureGate('queue_history_sync')`), which opens the renew or upgrade dialog and does not send the request. `LibraryHistoryScreen` `handleQueuePress` does the same before an Add by RSS add. `useAddByRssItemActions` does the same. Leave those files. That is the renew prompt on add (R36) and mark as played (R27) everywhere those hooks run.

`FullPlayerScreen` `handleMarkAsPlayed` checks `evaluateFeature('queue_history_sync')` and `openGate`. Do not edit `FullPlayerScreen.tsx`. Leave that check.

`FullPlayerActionRow` gates the queue icon (`testID` `full-player-queue`) with `gate="queue_history_sync"`. Do not edit that file. A later step opens that icon for a signed-in free account. My Library is the path this plan opens.

Queue reorder (`handleReorder` in `LibraryQueueScreen`) posts the add routes (`addItemBetween`, `addItemNext`, `addItemLast`, and the clip, soundbite, and Add by RSS twins). Those routes stay membership (plan 21), even when the row is already in the queue. At the start of `handleReorder`, when `isTierKnown` and `queue_history_sync` is denied, `openGate(access.reason)` and return before the optimistic reorder. While the tier is unknown, keep today's request and `handleGateError`.

`handlePlayAndRemove` plays and then reconciles. It is a play of a stored row plus the queue's own remove-on-play, not an add. Do not put the renew dialog on that tap.

## Tests

`queueHistoryMembershipBanner.test.ts`:

- Signed out: false, even when `queueSyncAllowed` is false.
- Signed in, tier unknown: false.
- Signed in, tier known, `queueSyncAllowed` true: false.
- Signed in, tier known, `queueSyncAllowed` false: true.

Do not render the screen.
