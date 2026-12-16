export function showQueueHistoryMembershipBanner(input: {
  isSignedIn: boolean;
  queueSyncAllowed: boolean;
}): boolean {
  return input.isSignedIn && !input.queueSyncAllowed;
}
