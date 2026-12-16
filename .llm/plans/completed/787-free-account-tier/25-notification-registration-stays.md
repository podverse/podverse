**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R79, R84

## Runs after

20

## Files

apps/api/src/test/account-follows-notifications.test.ts
apps/api/src/test/account-devices.test.ts

## Tests

`account-follows-notifications.test.ts` already asserts `403` `membership_expired` for `POST /notification/channel/type`. Keep it. Add device cases in `account-devices.test.ts`, which already mounts FCM, UnifiedPush, and web push. No controller edits. No Playwright spec or Maestro flow.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change any `skipMembershipStatus` or `requiredCapability` below.

Device registration stays membership. Create and update stay `false`. Delete, list, and locale update stay `true`, so a lapsed account can still drop a device.

- `accountFCMDevice.ts`: `create` and `update` false; `delete`, `getAllForAccount`, `updateLocaleForAccount` true
- `accountUPDevice.ts`: `create` and `update` false; `delete`, `getForAccount`, `updateLocaleForAccount`, `deleteAllForAccount` true
- `accountWebPushDevice.ts`: `create` and `update` false; `delete`, `getAllForAccount`, `updateLocaleForAccount` true

Notification writes that already require `ACCOUNT_ENTITLEMENT_CAPABILITY.allowNotifications` stay that way:

- `accountNotificationChannel.ts`: `create` and `bulkEnable` false with the capability; `delete` and `bulkDisable` true; `getByAccountAndChannel` and `getAllByAccount` true
- `accountNotificationPerson.ts`: `enable` and `setHostedShows` false with the capability; `disable` true
- `accountSettingsNotificationType.ts`: `create` false; `delete` true
- `accountNotification.ts` `updatePreferences`: keep the existing split. `skipMembershipStatus` is false, and `allowNotifications` is required, only when some preference sets `push_enabled` true. A body that does not enable push stays `skipMembershipStatus: true`.

Inbox reads stay available. Do not require membership on `getNotifications`, `getUnreadCount`, `markRead`, `markReadOne`, `markReadByItem`, or `getPreferences`. `accountSettingsNotification.ts` stays `skipMembershipStatus: true`.

## Tests

In `account-devices.test.ts`, with `membership_expires_at` in the past:

- FCM create: `403` `membership_expired`, create mock not called.
- FCM delete: the status the member delete case already expects, delete mock called.

In `account-follows-notifications.test.ts`:

- Keep the expired `POST /notification/channel/type` case.
- If `GET` notifications is already mounted, an expired session is not `403`. If it is not mounted, do not add the router.

Do not flip a flag.
