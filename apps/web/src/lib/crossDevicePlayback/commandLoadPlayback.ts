/** How a commanded load starts. Omitted and true play; false stays paused. */
export function commandLoadPlaybackFlags(shouldPlay: boolean | undefined): {
  isPlaying: boolean;
  shouldPlay: boolean;
} {
  const plays = shouldPlay !== false;
  return { isPlaying: plays, shouldPlay: plays };
}
