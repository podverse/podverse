import { describe, expect, it } from 'vitest';

import { showQueueHistoryMembershipBanner } from './queueHistoryMembershipBanner';

describe('showQueueHistoryMembershipBanner', () => {
  it('is false when signed out, even when queue sync is denied', () => {
    expect(
      showQueueHistoryMembershipBanner({
        isSignedIn: false,
        isTierKnown: true,
        queueSyncAllowed: false,
      })
    ).toBe(false);
  });

  it('is false when signed in and the tier is unknown', () => {
    expect(
      showQueueHistoryMembershipBanner({
        isSignedIn: true,
        isTierKnown: false,
        queueSyncAllowed: false,
      })
    ).toBe(false);
  });

  it('is false when signed in, the tier is known, and queue sync is allowed', () => {
    expect(
      showQueueHistoryMembershipBanner({
        isSignedIn: true,
        isTierKnown: true,
        queueSyncAllowed: true,
      })
    ).toBe(false);
  });

  it('is true when signed in, the tier is known, and queue sync is denied', () => {
    expect(
      showQueueHistoryMembershipBanner({
        isSignedIn: true,
        isTierKnown: true,
        queueSyncAllowed: false,
      })
    ).toBe(true);
  });
});
