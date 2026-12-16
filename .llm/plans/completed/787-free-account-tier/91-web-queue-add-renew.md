**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R37, R38

## Runs after

50, 90

## Files

apps/web/src/hooks/useQueueAddWithGate.ts
apps/web/src/hooks/useQueueAddWithGate.test.tsx
apps/web/src/components/List/Queues/ListQueueResourceRow.tsx
apps/web/src/components/List/Podcasts/Episodes/ListEpisodeRow.tsx
apps/web/src/components/List/Music/Albums/Tracks/ListTrackRow.tsx
apps/web/src/components/List/Clips/ListClipRow.tsx
apps/web/src/components/List/ItemSoundbites/ListItemSoundbiteRow.tsx
apps/web/src/components/List/Playlists/ListPlaylistResourceRow.tsx
apps/web/src/components/Common/Podcast/Episode/CommonEpisodeRow.tsx
apps/web/src/components/Common/Artist/Album/Track/CommonTrackListRow.tsx
apps/web/src/components/Core/Podcast/Episodes/CoreEpisodeHeaderPlaySection.tsx
apps/web/src/components/Core/Artist/Album/Track/CoreTrackHeaderPlaySection.tsx
apps/web/src/components/Media/Clip/ClipHeaderPlaySection.tsx
apps/web/src/components/Media/ItemSoundbite/ItemSoundbiteHeaderPlaySection.tsx
apps/web/src/components/AddByRSS/Podcast/Episode/AddByRSSEpisodeRow.tsx
apps/web/src/components/AddByRSS/Podcast/Episode/AddByRSSEpisodeDetailHeader.tsx
apps/web/src/components/AddByRSS/Artist/Album/Track/AddByRSSTrackRow.tsx
apps/web/src/components/AddByRSS/Artist/Album/Track/AddByRSSTrackDetailHeader.tsx
apps/web/e2e/queue-add-lapsed.spec.ts

## Tests

Add `useQueueAddWithGate.test.tsx` for the cases under **Before the request**. Add `apps/web/e2e/queue-add-lapsed.spec.ts`. No API integration test. No Maestro flow. Do not edit `membership-gating.spec.ts`. That spec stays a Trial member whose mocked 403 still runs, because `blockUnlessFeature` returns false for a member.

## Release scratchpad

## Adding to the queue asks for a membership

- Surfaces: web
- Change: Queue Next, Queue Last, and Mark as Played open the membership dialog for a signed-in account that cannot sync the queue, and they do not send the add. A lapsed Trial or Premium account gets the extend dialog. An account that is signed in and is not a member and is not expired gets the premium-required dialog. A member still sends the add. Signed out still gets the login dialog the row already opens.
- Who notices: a signed-in person whose Trial or Premium has ended, or a signed-in account with no membership, when they tap add to queue or mark as played on the website.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Before the request

`useQueueAddWithGate` is the shared add path. Episode rows, clip rows, track rows, playlist rows, Add by RSS rows, and the queue row's next and last actions already call `runQueueAdd`. Mark as played posts `*AddHistory` through `showToastPromise` and does not. Plan 21 keeps every add route, including add-to-history, on membership. Plan 50's `blockUnlessFeature` opens the dialog and returns true when the caller must stop.

At the start of `runQueueAdd`, call `blockUnlessFeature('queue_history_sync')`. When it returns true, return before `action`. Do not toast. When it returns false, keep today's try/catch: success toast, `emitQueueDataChangedEvent`, and `tryHandleMembershipGateError` before the error toast.

`blockUnlessFeature` returns false for `needs_account`. Callers keep their signed-out login dialog. Do not open the membership dialog for a signed-out visitor. Feature context stays `generic`. Do not edit `modalForMembership403.tsx`. `membershipRequiredModalProps` already has the two signed-in shapes.

Rewrite the hook comment so it describes this tap check and the 403 path as the same dialog. Do not cite a plan or a step number.

## Mark as played

Each handler that posts `reqQueueResourceItemAddHistory`, `reqQueueResourceClipAddHistory`, `reqQueueResourceItemSoundbiteAddHistory`, or `reqQueueResourceItemAddByRSSAddHistory` for mark as played keeps its signed-out login return, then calls `runQueueAdd` with that same promise and the success and error strings it already passes to `showToastPromise`. Drop `showToastPromise` around that call. `runQueueAdd` toasts.

Do not change download, playlist add, share, or like. Do not change queue remove. Plan 90 owns the history remove item. Leave that item's click on the delete.

The files are the mark-as-played handlers in the list under **Files**. `ListQueueResourceRow`, `ListEpisodeRow`, `ListTrackRow`, `ListClipRow`, and `ListItemSoundbiteRow` already have `runQueueAdd` for next and last. The other files already import `useQueueAddWithGate` or gain that import here. Do not edit `apps/web/src/utils/addByRSS/`.

## Unit test

Render the hook. Mock `useMembershipGate`.

- `blockUnlessFeature` returns true: `action` is not called, and no toast runs.
- `blockUnlessFeature` returns false and `action` resolves: the success toast runs.
- `blockUnlessFeature` returns false and `action` rejects with a non-membership error: the error toast runs.

Do not render a page.

## Playwright

`queue-add-lapsed.spec.ts`. Page `/episode/e2ePodResume03`. The heading `E2E Podcast No Stored Position` is the ready state, as in `membership-gating.spec.ts`. Copy `login` from `settings-developer.spec.ts`. Do not paste a password into a new line.

Before the click, fulfill GET `**/api/v2/queue/all-for-account/private` with one queue: `id_text` `e2eQLapsed1`, `medium_id` `MediumEnum.AV` from `@podverse/helpers`, `is_active_queue` true. Fulfill GET `**/api/v2/queue/*/resources/now-playing` with `null` and GET `**/api/v2/queue/*/resources/upcoming-all` with `[]`. Count POST `**/api/v2/queue/*/item/*/next` and POST `**/api/v2/queue/*/item/*/history`. A missing queue would skip `runQueueAdd`, so the stub is what makes a sent add visible.

`capturePageLoad`. When the step checks the dialog, pass the dialog as `scrollToElement`.

- Signed out: More Options, `Queue: Next`. The login dialog is visible. `Membership Expired` and `Premium Required` are absent. Both POST counts stay 0.
- `e2e-api-keys-expired@example.com`: More Options, `Queue: Next`. The dialog's accessible name is `Membership Expired`. The button name is `Extend Membership`. Both POST counts stay 0. The generic add-error toast is absent.
- Same account: More Options, `Mark as Played`. The same dialog. The history POST count stays 0.
- `e2e-api-keys-none@example.com`: More Options, `Queue: Next`. The dialog's accessible name is `Premium Required`. The button name is `Upgrade to Premium`. The next POST count stays 0.

Do not log in as `e2e-user@example.com` here. A member still POSTs, and `membership-gating.spec.ts` already covers that click.

## Out of this plan

Do not edit playback hooks, the banner component, `SubscribeButton.tsx`, or string catalogs. Reorder is plan 90. A play is not this dialog.
