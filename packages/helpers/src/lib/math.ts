/** Clamp a finite ratio to the inclusive range from zero to one. */
export const clampRatio = (value: number): number => {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
};

/**
 * Fraction of a saved listen, or null when there is nothing to draw.
 *
 * Position must be greater than zero and duration must be a positive length. A finished
 * listen stores position 0, so the bar stays hidden until playback starts again.
 */
export const savedPlaybackProgressRatio = (
  position: string | number | null | undefined,
  duration: string | number | null | undefined
): number | null => {
  const positionSeconds = typeof position === 'number' ? position : Number(position);
  const durationSeconds = typeof duration === 'number' ? duration : Number(duration);
  if (!Number.isFinite(positionSeconds) || positionSeconds <= 0) {
    return null;
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return null;
  }
  return clampRatio(positionSeconds / durationSeconds);
};
