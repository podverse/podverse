import { afterEach, describe, expect, it, vi } from 'vitest';

import { PLAY_START_SPINNER_GRACE_MS, PLAYBACK_START_QUIET_MS } from '@podverse/playback-core';

import {
  beginPlayStartSpinner,
  clearPlayStartSpinner,
  getPlayStartSpinnerSnapshot,
  notePlaybackStartBuffered,
  subscribeUnheardPlaybackStart,
} from './playStartSpinner';

describe('playStartSpinner', () => {
  afterEach(() => {
    clearPlayStartSpinner();
    vi.useRealTimers();
  });

  it('shows immediately when the start cannot already be buffered', () => {
    beginPlayStartSpinner('immediate');
    expect(getPlayStartSpinnerSnapshot().showing).toBe(true);
  });

  it('waits out the grace before showing, and never shows when audio arrives first', () => {
    vi.useFakeTimers();
    beginPlayStartSpinner('grace');
    expect(getPlayStartSpinnerSnapshot().showing).toBe(false);
    vi.advanceTimersByTime(PLAY_START_SPINNER_GRACE_MS - 1);
    expect(getPlayStartSpinnerSnapshot().showing).toBe(false);
    vi.advanceTimersByTime(1);
    expect(getPlayStartSpinnerSnapshot().showing).toBe(true);

    clearPlayStartSpinner();
    beginPlayStartSpinner('grace');
    clearPlayStartSpinner();
    vi.advanceTimersByTime(PLAY_START_SPINNER_GRACE_MS);
    expect(getPlayStartSpinnerSnapshot().showing).toBe(false);
  });

  it('keeps an immediate spinner when a later grace classification arrives', () => {
    vi.useFakeTimers();
    beginPlayStartSpinner('immediate');
    beginPlayStartSpinner('grace');
    expect(getPlayStartSpinnerSnapshot().showing).toBe(true);
    vi.advanceTimersByTime(PLAY_START_SPINNER_GRACE_MS);
    expect(getPlayStartSpinnerSnapshot().showing).toBe(true);
  });

  it('reports a start that never receives media and clears the spinner', () => {
    vi.useFakeTimers();
    const onUnheard = vi.fn();
    const unsubscribe = subscribeUnheardPlaybackStart(onUnheard);
    beginPlayStartSpinner('immediate');
    vi.advanceTimersByTime(PLAYBACK_START_QUIET_MS - 1);
    expect(onUnheard).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onUnheard).toHaveBeenCalledOnce();
    expect(getPlayStartSpinnerSnapshot().showing).toBe(false);
    unsubscribe();
  });

  it('restarts the quiet wait when the buffer grows', () => {
    vi.useFakeTimers();
    const onUnheard = vi.fn();
    const unsubscribe = subscribeUnheardPlaybackStart(onUnheard);
    beginPlayStartSpinner('immediate');
    vi.advanceTimersByTime(10_000);
    notePlaybackStartBuffered(1);
    vi.advanceTimersByTime(PLAYBACK_START_QUIET_MS - 1);
    expect(onUnheard).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onUnheard).toHaveBeenCalledOnce();
    unsubscribe();
  });
});
