import { describe, expect, it } from 'vitest';

import { showQueueHistoryMembershipBanner } from './queueHistoryMembershipBanner';

describe('showQueueHistoryMembershipBanner', () => {
  it('shows when a signed-in account cannot sync queue and history', () => {
    expect(showQueueHistoryMembershipBanner({ isSignedIn: true, queueSyncAllowed: false })).toBe(
      true
    );
  });

  it('hides when the visitor is signed out', () => {
    expect(showQueueHistoryMembershipBanner({ isSignedIn: false, queueSyncAllowed: false })).toBe(
      false
    );
    expect(showQueueHistoryMembershipBanner({ isSignedIn: false, queueSyncAllowed: true })).toBe(
      false
    );
  });

  it('hides when queue and history sync is allowed', () => {
    expect(showQueueHistoryMembershipBanner({ isSignedIn: true, queueSyncAllowed: true })).toBe(
      false
    );
  });
});
