**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R53

## Runs after

25, 50

## Files

apps/web/src/components/Media/Header/NotificationIconButton.tsx
apps/web/src/components/Settings/Panels/SettingsNotifications/SettingsNotifications.tsx
apps/web/src/components/Settings/Panels/SettingsNotifications/usePushChannelControls.ts
apps/web/src/components/Person/PersonNotificationSettings.tsx
apps/web/src/components/List/ListChannelSettings.tsx
apps/web/src/components/Auth/SignInPushPrompt.tsx
apps/web/e2e/notification-bell-lapsed.spec.ts

## Tests

Add `apps/web/e2e/notification-bell-lapsed.spec.ts`. Do not edit `settings-notifications.spec.ts`. That spec covers a member. No API integration test. No Maestro flow. Plan 25 locks which routes skip membership. Do not flip those flags.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays membership

`notifications` stays `membership` (plan 10). Signed-out checks stay first and still use the login copy they use today (`login_to_enable_notifications` / `login_to_disable_notifications`). Then call `blockUnlessFeature('notifications')` and return before the request only on the writes plan 25 marks as membership.

Enable, before the request:

- `NotificationIconButton` `toggleNotification`, only the branch that calls `reqAccountNotificationChannelCreate` (and the `requestNotificationPermission` that runs just before it). The delete branch does not call the block.
- `SettingsNotifications` `toggleNotificationTypeDefault`, only when `next` is true (`reqAccountSettingsNotificationTypeCreate`).
- `SettingsNotifications` `confirmApplyDialog`, only the bulk-enable call (`reqAccountNotificationChannelsBulkEnable`). Bulk disable does not call the block.
- `SettingsNotifications` `updatePreference`, only when `nextPushEnabled` is true. A body that leaves push off does not call the block. Plan 25 requires membership only when the update sets push on.
- `usePushChannelControls` `enableWebPush` and `enableUP`, before `requestNotificationPermission` or the UnifiedPush register. Disable paths do not call the block.
- `PersonNotificationSettings` `setAllow`, only when `next` is true (`reqAccountNotificationPersonEnable`). Disable does not call the block.
- `PersonNotificationSettings` `setTheirShows`, both directions (`reqAccountNotificationPersonHostedShows` requires membership to turn the flag either way).
- `ListChannelSettings` `toggleNotificationType`, only when `next` is true (`reqAccountNotificationChannelTypeCreate`). Delete does not call the block.
- `SignInPushPrompt`, only the control that registers push. Dismissing the prompt does not call the block.

Keep every existing `tryHandleMembershipGateError` catch.

## What stays available

Do not call `blockUnlessFeature` on:

- notification inbox reads, unread count, or mark-read (`NotificationsPageClient`, `useNotificationsUnreadCount`)
- `reqAccountSettingsNotificationUpdate` (auto-enable-on-subscribe). That route skips membership. The bulk-enable that the apply dialog may run afterwards is the gated call, above.
- channel, type, and person deletes, and bulk disable
- `requestNotificationPermission.ts` itself. Callers that are an explicit enable already block. `SubscribeButton`'s quiet register after subscribe stays on the 403 catch (plan 51). Do not edit that file.

`ListChannelSettings` `checkFeedForUpdates` is a directory feed refresh, not a notification write. Do not gate it in this plan. Its 403 path already calls `tryHandleMembershipGateError` with `manual_refresh`. A limit still returns null from plan 50. An expired membership 403 uses the shared dialog. Leave the function on that 403 path.

## Playwright

`apps/web/e2e/notification-bell-lapsed.spec.ts`. Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password.

Open `/podcast/e2ePodChnl001`. Click the button named `Enable Notifications for This Podcast`. The dialog name is `Membership Expired`. No POST whose path ends with `/account/notification/channel`. `capturePageLoad` with `scrollToElement` the dialog.

That bell is the enable path. The other enable taps in this plan use the same `blockUnlessFeature('notifications')` call. Do not add a spec per toggle.

## Out of this plan

Do not edit string catalogs, the API, device-registration controllers, or the membership modal. Inbox stays readable. Turning a notification off stays available.
