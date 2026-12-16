**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R52

## Runs after

10, 70

## Files

apps/mobile/src/lib/notifications/notificationWriteAccess.ts
apps/mobile/src/lib/notifications/notificationWriteAccess.test.ts
apps/mobile/src/hooks/useChannelNotifications.ts
apps/mobile/src/hooks/usePersonNotifications.ts

## Tests

Add `apps/mobile/src/lib/notifications/notificationWriteAccess.test.ts` for the cases under **What a press does**. Leave `notificationsBellPress.test.ts` as it is. No API integration test, Playwright spec, or Maestro flow. Do not edit `notifications-inbox.yaml`.

## Release scratchpad

## Notification switches keep the membership check

- Surfaces: mobile
- Change: Turning channel notifications on or off, changing a channel type, turning a person on, and changing a person's shows still ask for a membership when the account is known and the membership is not valid. Turning a person off still does not. While the account snapshot is still loading, those switches do not open a sign-in dialog. The Home bell is unchanged.
- Who notices: no one in ordinary use. A channel notification switch no longer opens a sign-in dialog during the moment after sign-in before the account snapshot arrives.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays

`notifications` stays `membership` in plan 10. Call `evaluateFeature('notifications')`. Do not add a key.

`resolveNotificationsBellPress` in `apps/mobile/src/lib/notifications/notificationsBellPress.ts` already gates the Home bell. Signed out is `needs_account`. A known tier that is denied uses that access reason. A signed-in user whose snapshot has not arrived opens the inbox. Do not edit `HomeNotificationsBell.tsx` or that function.

Plan 25 leaves notification inbox reads available on the API, and leaves person disable and channel disable available on the API. This plan does not change those routes. On the phone, channel off and channel type off stay behind the membership gate, which is what `runWrite` does today. Person off stays without that gate, which is what `setAllow(false)` does today. Do not make those two match.

Plan 70 owns the dialog text and which screen the confirm button opens. This plan only calls `openGate` with a reason.

## What a press does

Add `notificationWriteAccess` in `apps/mobile/src/lib/notifications/notificationWriteAccess.ts`.

```ts
export type NotificationWrite =
  | 'channel_on'
  | 'channel_off'
  | 'channel_type_on'
  | 'channel_type_off'
  | 'person_on'
  | 'person_off'
  | 'person_shows';

export function notificationWriteAccess(input: {
  write: NotificationWrite;
  isSignedIn: boolean;
  isTierKnown: boolean;
  notificationsAllowed: boolean;
}): 'run' | 'login' | 'wait' | 'membership'
```

- Not signed in: `login` for every write.
- `person_off`, signed in: `run`. Do not read `isTierKnown` or `notificationsAllowed`.
- Any other write, signed in, `isTierKnown` false: `wait`.
- Any other write, signed in, tier known, `notificationsAllowed` true: `run`.
- Any other write, signed in, tier known, `notificationsAllowed` false: `membership`.

`notificationsAllowed` is `evaluateFeature('notifications').allowed`.

On `login`, `openGate('needs_account')` and return. On `membership`, `openGate(membership.isExpired ? 'membership_expired' : 'needs_membership')` and return. On `wait` or `run`, perform the request the hook already performs, and keep `handleGateError` on the catch.

## Call sites

`useChannelNotifications`: `setEnabled(true)` is `channel_on`, `setEnabled(false)` is `channel_off`, `setTypeEnabled(_, true)` is `channel_type_on`, `setTypeEnabled(_, false)` is `channel_type_off`. Call the function once at the start of `runWrite`, and pass the write in. Remove the inline `evaluateFeature` check so it cannot disagree with the function. Keep the `isSaving` guard, the push prompt on channel on, and `handleGateError`.

`usePersonNotifications`: `setAllow(true)` is `person_on`, `setAllow(false)` is `person_off`, `setTheirShows` is `person_shows`. Replace the inline checks with the function. Keep the requests and `handleGateError`.

## Tests

- Every write, not signed in: `login`.
- `person_off`, signed in, including tier unknown and `notificationsAllowed` false: `run`.
- Every write except `person_off`, signed in, tier unknown, `notificationsAllowed` false: `wait`.
- Those writes, signed in, tier known, `notificationsAllowed` true: `run`.
- Those writes, signed in, tier known, `notificationsAllowed` false: `membership`.

## Out of this plan

Do not edit `HomeNotificationsBell.tsx`, `notificationsBellPress.ts`, `useFeatureGate.ts`, device registration, or string catalogs.
