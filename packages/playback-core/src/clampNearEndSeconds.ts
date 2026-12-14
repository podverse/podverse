/**
 * Keep a saved playhead, including one in the last few seconds of the file.
 *
 * A position past a known duration is the end of the file, so time remaining is 0 and the next
 * play starts there. When `durationSeconds` is `0` or negative, `currentSeconds` passes through.
 * Both inputs are expected to already be finite non-negative seconds (`parsePlaybackSeconds`).
 */
export function clampNearEndSeconds({
  currentSeconds,
  durationSeconds,
}: {
  currentSeconds: number;
  durationSeconds: number;
}): number {
  if (durationSeconds > 0 && currentSeconds > durationSeconds) {
    return durationSeconds;
  }
  return currentSeconds;
}

/** Clamp a playback position before persisting to storage or the server. */
export function clampPlaybackPositionForStorage(
  positionSeconds: number,
  durationSeconds: number | undefined
): number {
  if (durationSeconds !== undefined && durationSeconds > 0) {
    return clampNearEndSeconds({ currentSeconds: positionSeconds, durationSeconds });
  }
  return positionSeconds;
}

/** Seconds a commanded start backs off from the end of this device's file. */
export const COMMAND_START_FILE_END_BACKOFF_SECONDS = 5;

/**
 * Where a position sent by another device starts in the file this device loaded.
 *
 * Below the file's duration the position is kept. At or past it, playback starts
 * `COMMAND_START_FILE_END_BACKOFF_SECONDS` before the end (never below 0), so the item plays its
 * last seconds instead of ending at once. With no known duration (`undefined`, `null`, not finite,
 * or not positive) the position is kept. Negative or non-finite positions start at 0.
 */
export function clampCommandStartToFileEnd({
  seconds,
  fileDurationSeconds,
}: {
  seconds: number;
  fileDurationSeconds: number | null | undefined;
}): number {
  const start = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  if (
    fileDurationSeconds === null ||
    fileDurationSeconds === undefined ||
    !Number.isFinite(fileDurationSeconds) ||
    fileDurationSeconds <= 0
  ) {
    return start;
  }
  if (start >= fileDurationSeconds) {
    return Math.max(0, fileDurationSeconds - COMMAND_START_FILE_END_BACKOFF_SECONDS);
  }
  return start;
}
