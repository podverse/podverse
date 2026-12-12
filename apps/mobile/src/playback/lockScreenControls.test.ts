import { describe, expect, it } from 'vitest';

import {
  DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS,
  resolveLockScreenPodcastControls,
} from './lockScreenControls';

describe('resolveLockScreenPodcastControls', () => {
  it('defaults to time jumps', () => {
    expect(DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS).toBe('time-jumps');
    expect(resolveLockScreenPodcastControls('time-jumps', true)).toEqual({
      chapterPress: false,
      track: false,
    });
    expect(resolveLockScreenPodcastControls('time-jumps', false)).toEqual({
      chapterPress: false,
      track: false,
    });
  });

  it('keeps episode skip on the track buttons with or without chapters', () => {
    expect(resolveLockScreenPodcastControls('episode-skip', true)).toEqual({
      chapterPress: false,
      track: true,
    });
    expect(resolveLockScreenPodcastControls('episode-skip', false)).toEqual({
      chapterPress: false,
      track: true,
    });
  });

  it('uses chapter presses when chapters exist and episode skip when they do not', () => {
    expect(resolveLockScreenPodcastControls('chapter-then-episode', true)).toEqual({
      chapterPress: true,
      track: true,
    });
    expect(resolveLockScreenPodcastControls('chapter-then-episode', false)).toEqual({
      chapterPress: false,
      track: true,
    });
  });

  it('uses chapter presses when chapters exist and time jumps when they do not', () => {
    expect(resolveLockScreenPodcastControls('chapter-then-time-jumps', true)).toEqual({
      chapterPress: true,
      track: true,
    });
    expect(resolveLockScreenPodcastControls('chapter-then-time-jumps', false)).toEqual({
      chapterPress: false,
      track: false,
    });
  });
});
