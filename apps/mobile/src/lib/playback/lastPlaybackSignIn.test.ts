import { describe, expect, it } from 'vitest';

import { shouldAdoptAccountQueueHead, shouldClearLastPlaybackOnSignIn } from './lastPlaybackSignIn';

describe('last playback sign-in', () => {
  it('clears the resume and adopts the account queue when queue sync is allowed', () => {
    const input = { queueSyncAllowed: true };
    expect(shouldClearLastPlaybackOnSignIn(input)).toBe(true);
    expect(shouldAdoptAccountQueueHead(input)).toBe(true);
  });

  it('keeps the resume and does not adopt the account queue when queue sync is not allowed', () => {
    const input = { queueSyncAllowed: false };
    expect(shouldClearLastPlaybackOnSignIn(input)).toBe(false);
    expect(shouldAdoptAccountQueueHead(input)).toBe(false);
  });
});
