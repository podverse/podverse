import { describe, expect, it } from 'vitest';

import { canRunRemotePlaybackCommand } from './playbackCommandTarget';

const BASE = {
  thisTabHoldsAudio: false,
  claimPending: false,
  mediaElementPlaying: false,
};

describe('canRunRemotePlaybackCommand', () => {
  it('accepts when this tab already holds the audio', () => {
    expect(canRunRemotePlaybackCommand({ ...BASE, thisTabHoldsAudio: true })).toBe(true);
  });

  it('accepts while a claim from playing media is still in flight', () => {
    expect(
      canRunRemotePlaybackCommand({
        ...BASE,
        claimPending: true,
        mediaElementPlaying: true,
      })
    ).toBe(true);
  });

  it('rejects a pending claim that has no playing media and a tab holding no audio', () => {
    expect(canRunRemotePlaybackCommand({ ...BASE, claimPending: true })).toBe(false);
    expect(canRunRemotePlaybackCommand({ ...BASE, mediaElementPlaying: true })).toBe(false);
  });
});
