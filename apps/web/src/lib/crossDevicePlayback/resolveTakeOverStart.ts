import type {
  DTOPlaybackResourceRef,
  DTOPlaybackState,
  PlaybackSpeedValue,
} from '@podverse/helpers';
import { estimatePlaybackPositionSeconds } from '@podverse/helpers';

import { nearestPlaybackSpeedValue } from './playbackResource';

export type TakeOverStart = {
  resource: DTOPlaybackResourceRef;
  /** Null: saved position, or the live point. */
  startSeconds: number | null;
  /** Null when live. */
  rate: PlaybackSpeedValue | null;
  /** False when the sending device is paused or still loading. */
  shouldPlay: boolean;
};

/** A take-over plays only when the sending device is already playing. */
function takeOverShouldPlay(status: DTOPlaybackState['status']): boolean {
  return status === 'playing';
}

/**
 * Where a take-over starts: the sending device's estimated position (clamped only to its own
 * `duration_seconds`), at its speed, playing only when that device is playing. The clamp to this
 * tab's file end happens when the file reports its duration, so no local duration is read here. A
 * livestream starts at its live point.
 */
export function resolveTakeOverStart(params: {
  state: DTOPlaybackState;
  receivedAtMs: number;
  nowMs: number;
}): TakeOverStart | null {
  const { state, receivedAtMs, nowMs } = params;
  if (state.resource === null) {
    return null;
  }
  const shouldPlay = takeOverShouldPlay(state.status);
  if (state.is_live) {
    return { resource: state.resource.ref, startSeconds: null, rate: null, shouldPlay };
  }
  return {
    resource: state.resource.ref,
    startSeconds: estimatePlaybackPositionSeconds({ state, receivedAtMs, nowMs }),
    rate: nearestPlaybackSpeedValue(state.rate),
    shouldPlay,
  };
}
