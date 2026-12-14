import { clampNearEndSeconds } from './clampNearEndSeconds.js';
import { parsePlaybackSeconds } from './parsePlaybackSeconds.js';

export type AbridgedSeekInput = {
  p?: unknown;
  d?: unknown;
};

export type ResumeSeekFromAbridgedParams = {
  abridged: AbridgedSeekInput | null | undefined;
  explicitSeconds?: unknown;
  durationHintSeconds?: unknown;
  /** Clips and soundbites replay from the start when the saved place is in the last few seconds. */
  restartNearEnd?: boolean;
};

const RESTART_NEAR_END_SECONDS = 5;

function restartNearEndSeconds(currentSeconds: number, durationSeconds: number): number | null {
  if (durationSeconds > 0 && currentSeconds >= durationSeconds - RESTART_NEAR_END_SECONDS) {
    return 0;
  }
  return null;
}

/**
 * Resolve the final seek position seconds for a resume-style load.
 *
 * Precedence (mirrors the decision-matrix anonymous-restore and
 * queue-load rows):
 *
 * 1. **Explicit caller-supplied seconds win.** When the caller passes a
 *    finite non-negative `explicitSeconds` (snapshot, queue
 *    `playback_position`, etc.), that value is used. A position past a
 *    known duration is the end of the file.
 * 2. **Invalid explicit falls through** (negative, NaN, non-finite,
 *    non-numeric, empty string, `null`, `undefined`). Treated as no
 *    explicit override, the helper then reads the abridged row.
 * 3. **Abridged `p`/`d` parsed via `parsePlaybackSeconds`.** Either may
 *    independently fail to parse; missing `p` resolves to `0`. A position
 *    past a known duration is the end of the file. A clip or soundbite with
 *    `restartNearEnd` starts over when that place is in the last few seconds.
 *
 * Used by `resolvePlaybackLoadDecision` for item / clip / soundbite resume paths.
 */
export function resumeSeekFromAbridged({
  abridged,
  durationHintSeconds,
  explicitSeconds,
  restartNearEnd = false,
}: ResumeSeekFromAbridgedParams): number {
  const durationSeconds =
    parsePlaybackSeconds(abridged?.d) ?? parsePlaybackSeconds(durationHintSeconds) ?? 0;

  const parsedExplicit = parsePlaybackSeconds(explicitSeconds);
  if (parsedExplicit !== undefined) {
    if (restartNearEnd) {
      const restarted = restartNearEndSeconds(parsedExplicit, durationSeconds);
      if (restarted !== null) {
        return restarted;
      }
    }
    return durationSeconds > 0
      ? clampNearEndSeconds({ currentSeconds: parsedExplicit, durationSeconds })
      : parsedExplicit;
  }

  const currentSeconds = parsePlaybackSeconds(abridged?.p) ?? 0;
  if (restartNearEnd) {
    const restarted = restartNearEndSeconds(currentSeconds, durationSeconds);
    if (restarted !== null) {
      return restarted;
    }
  }
  return clampNearEndSeconds({ currentSeconds, durationSeconds });
}
