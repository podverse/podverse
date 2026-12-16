export type NotificationWrite =
  | 'channel_on'
  | 'channel_off'
  | 'channel_type_on'
  | 'channel_type_off'
  | 'person_on'
  | 'person_off'
  | 'person_shows';

/**
 * What a notification switch may do before it writes.
 * Signed out asks for an account.
 * Turning a person off runs once signed in.
 * Any other write waits while the account snapshot is still loading, so that
 * window does not open a sign-in dialog.
 * A known tier with notifications allowed sends the write.
 * A known tier without that allowance opens the membership gate and sends nothing.
 */
export function notificationWriteAccess(input: {
  write: NotificationWrite;
  isSignedIn: boolean;
  isTierKnown: boolean;
  notificationsAllowed: boolean;
}): 'run' | 'login' | 'wait' | 'membership' {
  if (!input.isSignedIn) {
    return 'login';
  }
  if (input.write === 'person_off') {
    return 'run';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  return input.notificationsAllowed ? 'run' : 'membership';
}
