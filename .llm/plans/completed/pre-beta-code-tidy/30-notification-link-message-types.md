**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9

## Runs after

none

## Files

- packages/helpers/src/lib/appRoutes.ts
- packages/helpers/src/lib/notificationDestination.ts
- packages/helpers/src/lib/accountNotificationLine.ts

## Tests

Add one unit test in `packages/helpers/src/lib/notificationDestination.test.ts`. Do not change existing assertions.

The new test calls `isNotificationLinkMessageType` and expects true for each of these strings, in any order: `new`, `new-episode`, `new-podcast`, `new-video`, `new-video-channel`, `new-track`, `new-album`, `podcast-index-feed`, `livestream-started`, `livestream-scheduled`. It expects false for `new-item` and for `nope`. List those ten strings in the test. Do not build the expected list by spreading `NOTIFICATION_LINK_MESSAGE_TYPES`, or dropping a member would still pass.

Existing tests stay as they are:

- `notificationDestination.test.ts` already resolves destinations for `new`, `new-episode`, `new-podcast`, `new-track`, `new-album`, `podcast-index-feed`, `livestream-started`, and `livestream-scheduled`.
- `accountNotificationLine.test.ts` formats lines for `new-episode`, `new-podcast`, `new-video-channel`, `new-album`, `podcast-index-feed`, `livestream-started`, and `livestream-scheduled`.

No API integration, Playwright, or Maestro change. This stays inside `@podverse/helpers`.

## Release scratchpad

none

## Issue

none

## Change

One runtime list of notification link message types, owned by `appRoutes.ts` next to the type. Delete the two copies.

The type today is the hand-written union `NotificationLinkMessageType` in `appRoutes.ts` (the block that starts at the comment `Message types that map to in-app / push deep-link paths.`). The same ten strings are copied as `NOTIFICATION_LINK_MESSAGE_TYPES` in `notificationDestination.ts` (the const just above `RESOURCE_TYPE_DESTINATIONS`) and again in `accountNotificationLine.ts` (the const at the top of the file, with `as const satisfies`). A new string added to only one of those lists would be accepted on one path and dropped on the other. `satisfies readonly NotificationLinkMessageType[]` does not require every union member to be present.

Replace the hand-written union with this const and a derived type. Keep this order. Do not add, drop, or rename a member.

```typescript
/** Message types that map to in-app / push deep-link paths. */
export const NOTIFICATION_LINK_MESSAGE_TYPES = [
  'new',
  'new-episode',
  'new-podcast',
  'new-video',
  'new-video-channel',
  'new-track',
  'new-album',
  'podcast-index-feed',
  'livestream-started',
  'livestream-scheduled',
] as const;

export type NotificationLinkMessageType = (typeof NOTIFICATION_LINK_MESSAGE_TYPES)[number];
```

`getNotificationLinkPathPrefix` and `buildNotificationLinkPath` stay as they are, still switching on `NotificationLinkMessageType`. Do not edit `index.ts`. `export * from './lib/appRoutes.js'` will publish the const. That is an added export of the same ten strings, not a new value.

### notificationDestination.ts

Delete the local `NOTIFICATION_LINK_MESSAGE_TYPES` array.

Add a value import from `./appRoutes.js`. Keep the existing type import from that module on its own line. The file already imports route builders from `./appRoutes.js`; add `NOTIFICATION_LINK_MESSAGE_TYPES` to that value import. Do not mix `type` into the value import.

`isNotificationLinkMessageType` stays exported from this file. `packages/notifications` imports it from `@podverse/helpers`, and this file is re-exported by `packages/helpers/src/index.ts`. Do not move the function and do not edit `packages/notifications`.

The current body casts the array to `readonly string[]` and calls `includes`. After the const is a tuple, replace that body with a loop so the file does not gain a type assertion:

```typescript
export const isNotificationLinkMessageType = (
  value: string
): value is NotificationLinkMessageType => {
  for (const messageType of NOTIFICATION_LINK_MESSAGE_TYPES) {
    if (value === messageType) {
      return true;
    }
  }
  return false;
};
```

A string in the list still returns true. Any other string still returns false. Do not trim inside this function. Callers that need trimming already trim before they call it.

### accountNotificationLine.ts

Delete the local `NOTIFICATION_LINK_MESSAGE_TYPES` array.

Import the const from `./appRoutes.js` on a value-import line. Keep `import type { NotificationLinkMessageType }` on its own line.

`readMessageType` keeps its loop. Point the loop at the imported const. It still trims through `readString` and returns null when the trimmed string is not in the list.

Leave `PUBLISHER_CHANNEL_MESSAGE_TYPES` in this file. It is a subset (`new-podcast`, `new-video-channel`, `new-album`, `podcast-index-feed`), not a second copy of the full list.

## Do not

- Do not edit `packages/helpers/src/lib/accountNotificationType.ts`. `AccountNotificationTypeEnum` uses `new-item`, not `new`, and is a different set.
- Do not edit mobile banner kinds, worker seed lists, or web notification labels. Those lists are subsets or copy, not this membership check.
- Do not change route strings, `APP_ROUTES`, or the switch arms in `getNotificationLinkPathPrefix` and `buildNotificationLinkPath`.
- Do not edit `packages/helpers/src/index.ts`.
