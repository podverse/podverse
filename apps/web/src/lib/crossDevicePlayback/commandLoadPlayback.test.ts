import { describe, expect, it } from 'vitest';

import { commandLoadPlaybackFlags } from './commandLoadPlayback';

describe('commandLoadPlaybackFlags', () => {
  it('plays when the caller omits the flag or asks to play', () => {
    expect(commandLoadPlaybackFlags(undefined)).toEqual({ isPlaying: true, shouldPlay: true });
    expect(commandLoadPlaybackFlags(true)).toEqual({ isPlaying: true, shouldPlay: true });
  });

  it('stays paused when the caller says not to play', () => {
    expect(commandLoadPlaybackFlags(false)).toEqual({ isPlaying: false, shouldPlay: false });
  });
});
