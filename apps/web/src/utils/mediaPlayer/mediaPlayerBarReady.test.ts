import { describe, expect, it } from 'vitest';

import { isMediaPlayerStripDecisionReady } from './mediaPlayerBarReady';

const localPending = {
  hasClip: false,
  hasSoundbite: false,
  hasFullItem: true,
  hasAddByRSS: false,
  chaptersKnown: false,
  remoteDisplay: false,
  remoteResourceStatus: 'none' as const,
};

describe('isMediaPlayerStripDecisionReady', () => {
  it('keeps a full item hidden while chapters are pending', () => {
    expect(isMediaPlayerStripDecisionReady(localPending)).toBe(false);
  });

  it('is ready when a full item has a known chapter list', () => {
    expect(isMediaPlayerStripDecisionReady({ ...localPending, chaptersKnown: true })).toBe(true);
  });

  it('is ready when a clip is on the player even if chapters are pending', () => {
    expect(isMediaPlayerStripDecisionReady({ ...localPending, hasClip: true })).toBe(true);
  });

  it('is ready when a soundbite is on the player even if chapters are pending', () => {
    expect(isMediaPlayerStripDecisionReady({ ...localPending, hasSoundbite: true })).toBe(true);
  });

  it('keeps an Add by RSS item hidden while chapters are pending', () => {
    expect(
      isMediaPlayerStripDecisionReady({
        ...localPending,
        hasFullItem: false,
        hasAddByRSS: true,
      })
    ).toBe(false);
  });

  it('is ready when an Add by RSS item has confirmed chapters', () => {
    expect(
      isMediaPlayerStripDecisionReady({
        ...localPending,
        hasFullItem: false,
        hasAddByRSS: true,
        chaptersKnown: true,
      })
    ).toBe(true);
  });

  it('keeps the remote bar hidden while the resource is loading', () => {
    expect(
      isMediaPlayerStripDecisionReady({
        ...localPending,
        hasFullItem: false,
        remoteDisplay: true,
        remoteResourceStatus: 'loading',
      })
    ).toBe(false);
  });

  it('is ready when the remote resource has settled', () => {
    expect(
      isMediaPlayerStripDecisionReady({
        ...localPending,
        hasFullItem: false,
        remoteDisplay: true,
        remoteResourceStatus: 'ready',
      })
    ).toBe(true);
  });
});
