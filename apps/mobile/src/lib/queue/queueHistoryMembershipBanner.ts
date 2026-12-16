/**
 * Queue and history stay readable after membership ends. The banner is for a signed-in account
 * whose tier is known and whose queue sync is denied. A missing account snapshot leaves the tier
 * unknown, and the banner stays off until that snapshot arrives.
 */
export function showQueueHistoryMembershipBanner(input: {
  isSignedIn: boolean;
  isTierKnown: boolean;
  queueSyncAllowed: boolean;
}): boolean {
  return input.isSignedIn && input.isTierKnown && input.queueSyncAllowed === false;
}
