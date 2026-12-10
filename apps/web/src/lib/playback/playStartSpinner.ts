import { useSyncExternalStore } from 'react';

import type { LivePositionAction, PlayStartFeedback } from '@podverse/playback-core';
import {
  PLAY_START_SPINNER_GRACE_MS,
  PLAYBACK_START_QUIET_MS,
  resolvePlayStartFeedback,
  resolveUnheardPlaybackStart,
} from '@podverse/playback-core';

/**
 * Whether the persistent player play control is waiting on audio for the current play request.
 * List and detail play buttons do not read this.
 */

export type PlayStartSpinnerSnapshot = {
  showing: boolean;
};

const listeners = new Set<() => void>();
const unheardListeners = new Set<() => void>();

let showing = false;
let graceTimer: ReturnType<typeof setTimeout> | null = null;
let quietTimer: ReturnType<typeof setTimeout> | null = null;
let quietPoll: ReturnType<typeof setInterval> | null = null;
let quietBaseline: number | null = null;
let snapshot: PlayStartSpinnerSnapshot = { showing: false };
let nonLiveMedia: HTMLMediaElement | null = null;
let watchedMedia: HTMLMediaElement | null = null;

const emit = (): void => {
  snapshot = { showing };
  for (const listener of listeners) {
    listener();
  }
};

const setShowing = (next: boolean): void => {
  if (showing === next) {
    return;
  }
  showing = next;
  emit();
};

const clearGraceTimer = (): void => {
  if (graceTimer !== null) {
    clearTimeout(graceTimer);
    graceTimer = null;
  }
};

const clearQuietWatch = (): void => {
  if (quietTimer !== null) {
    clearTimeout(quietTimer);
    quietTimer = null;
  }
  if (quietPoll !== null) {
    clearInterval(quietPoll);
    quietPoll = null;
  }
};

const readBufferedEnd = (media: HTMLMediaElement | null): number | null => {
  if (media === null) {
    return null;
  }
  const ranges = media.buffered;
  if (ranges.length === 0) {
    return 0;
  }
  return ranges.end(ranges.length - 1);
};

const notifyUnheardPlaybackStart = (): void => {
  const callbacks = [...unheardListeners];
  clearPlayStartSpinner();
  for (const listener of callbacks) {
    listener();
  }
};

const armUnheardQuietWatch = (): void => {
  clearQuietWatch();
  quietTimer = setTimeout(() => {
    quietTimer = null;
    const decision = resolveUnheardPlaybackStart({
      awaitingAudible: true,
      hasPlayed: false,
      quietMs: PLAYBACK_START_QUIET_MS,
      bufferedSeconds: quietBaseline,
      baselineBufferedSeconds: quietBaseline,
    });
    if (decision === 'fail') {
      notifyUnheardPlaybackStart();
    }
  }, PLAYBACK_START_QUIET_MS);
  quietPoll = setInterval(() => {
    const bufferedSeconds = readBufferedEnd(watchedMedia ?? nonLiveMedia);
    if (bufferedSeconds === null) {
      return;
    }
    notePlaybackStartBuffered(bufferedSeconds);
  }, 1000);
};

/** The non-live element the player bar resumes. The live element is classified separately. */
export const bindNonLivePlayMedia = (media: HTMLMediaElement | null): void => {
  nonLiveMedia = media;
};

export const getBoundNonLivePlayMedia = (): HTMLMediaElement | null => nonLiveMedia;

export const beginPlayStartSpinner = (feedback: PlayStartFeedback): void => {
  // A live seek that already showed the spinner must not fall back to the pause icon when the
  // playhead is then classified as in place.
  if (feedback === 'grace' && showing) {
    return;
  }
  quietBaseline = null;
  armUnheardQuietWatch();
  clearGraceTimer();
  if (feedback === 'immediate') {
    setShowing(true);
    return;
  }
  setShowing(false);
  graceTimer = setTimeout(() => {
    graceTimer = null;
    setShowing(true);
  }, PLAY_START_SPINNER_GRACE_MS);
};

export const beginPlayStartForMedia = (
  media: HTMLMediaElement,
  liveAction: LivePositionAction | null
): void => {
  watchedMedia = media;
  const url = media.currentSrc || media.src;
  beginPlayStartSpinner(
    resolvePlayStartFeedback({
      isLocalFile: liveAction === null && (url.startsWith('file:') || url.startsWith('blob:')),
      liveAction,
      sourceAlreadyPlayable:
        liveAction === null && media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
    })
  );
};

/**
 * A larger buffered end restarts the quiet wait. The same end leaves the wait running.
 */
export const notePlaybackStartBuffered = (bufferedSeconds: number): void => {
  if (quietTimer === null || !Number.isFinite(bufferedSeconds)) {
    return;
  }
  const decision = resolveUnheardPlaybackStart({
    awaitingAudible: true,
    hasPlayed: false,
    quietMs: 0,
    bufferedSeconds,
    baselineBufferedSeconds: quietBaseline,
  });
  if (decision !== 'reset-quiet') {
    return;
  }
  quietBaseline = bufferedSeconds;
  armUnheardQuietWatch();
};

/** Fires once when a play request waits out the quiet period without new media. */
export const subscribeUnheardPlaybackStart = (listener: () => void): (() => void) => {
  unheardListeners.add(listener);
  return () => {
    unheardListeners.delete(listener);
  };
};

export const clearPlayStartSpinner = (): void => {
  clearGraceTimer();
  clearQuietWatch();
  quietBaseline = null;
  setShowing(false);
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = (): PlayStartSpinnerSnapshot => snapshot;

export const getPlayStartSpinnerSnapshot = getSnapshot;

export const usePlayStartSpinner = (): boolean => {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot).showing;
};
