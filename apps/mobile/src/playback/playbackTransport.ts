import type { PlaybackStateValue } from '../../modules/podverse-media-engine';

/**
 * What the mini player and full-player transport button show.
 *
 * List rows and episode/podcast detail play controls stay play/pause only — loading and error
 * belong on this chrome so those lists do not re-render a spinner per row.
 */
export type PlaybackTransportState = 'error' | 'loading' | 'paused' | 'playing';

/** Engine states that mean "waiting on bytes" rather than a settled transport position. */
export const isEngineBufferingState = (state: PlaybackStateValue): boolean => {
  return state === 'loading' || state === 'stalled';
};

/** Engine states that prove the current source has enough media to start playing. */
export const isEnginePlayableState = (state: PlaybackStateValue): boolean => {
  return state === 'ended' || state === 'paused' || state === 'playing' || state === 'ready';
};

/**
 * Transport glyph for an engine state, or `null` when the state must not change the glyph.
 *
 * The spinner means a play request has not produced audio yet. A start-play load
 * (`pendingStart`) owns the glyph until that audio starts: startup beats stay off the
 * button, except `playing` and `error`. `awaitingAudible` is that same wait after the
 * grace, or immediately when the start cannot already be buffered, so `loading` and
 * `stalled` show the spinner even though the source has played before. Once audio has
 * started, a later stall keeps the current glyph.
 */
export const playbackTransportForEngineState = (
  state: PlaybackStateValue,
  sourcePlayable: boolean,
  pendingStart = false,
  awaitingAudible = false
): PlaybackTransportState | null => {
  if (state === 'error') {
    return 'error';
  }
  if (state === 'playing') {
    return 'playing';
  }
  // During the grace the pause icon is already showing. Startup beats, including a
  // one-frame stall, must not replace it.
  if (pendingStart && !awaitingAudible) {
    return null;
  }
  if (isEngineBufferingState(state)) {
    if (awaitingAudible || !sourcePlayable) {
      return 'loading';
    }
    return null;
  }
  if (pendingStart) {
    return null;
  }
  if (state === 'idle') {
    return null;
  }
  return 'paused';
};
