/** The next check and item count after a successful add or remove. */
export function nextPlaylistMembership(
  itemCount: number,
  contained: boolean
): { contained: boolean; itemCount: number } {
  const nextContained = !contained;
  const delta = nextContained ? 1 : -1;
  const nextCount = itemCount + delta;
  return {
    contained: nextContained,
    itemCount: nextCount < 0 ? 0 : nextCount,
  };
}
