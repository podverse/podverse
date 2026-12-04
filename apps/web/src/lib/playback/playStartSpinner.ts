import { useSyncExternalStore } from 'react';

import type { LivePositionAction, PlayStartFeedback } from '@podverse/playback-core';
import { PLAY_START_SPINNER_GRACE_MS, resolvePlayStartFeedback } from '@podverse/playback-core';

/**
 * Whether the persistent player play control is waiting on audio for the current play request.
 * List and detail play buttons do not read this.
 */

export type PlayStartSpinnerSnapshot = {
  showing: boolean;
};

const listeners = new Set<() => void>();

let showing = false;
let graceTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: PlayStartSpinnerSnapshot = { showing: false };
let nonLiveMedia: HTMLMediaElement | null = null;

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

export const clearPlayStartSpinner = (): void => {
  clearGraceTimer();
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
