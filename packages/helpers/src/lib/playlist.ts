export const PLAYLIST_LIKES_MEMBERSHIP_MAX_IDS = 1000;

function playlistErrorText(error: unknown): string {
  const parts: string[] = [];
  if (error instanceof Error && error.message.length > 0) {
    parts.push(error.message);
  }
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return parts.join(' ');
  }
  const response = error.response;
  if (typeof response !== 'object' || response === null) {
    return parts.join(' ');
  }
  if ('status' in response && response.status === 409) {
    parts.push('409');
  }
  if (!('data' in response)) {
    return parts.join(' ');
  }
  const data = response.data;
  if (typeof data === 'string') {
    parts.push(data);
  } else if (
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    typeof data.message === 'string'
  ) {
    parts.push(data.message);
  }
  return parts.join(' ');
}

/**
 * The add hit a playlist-resource unique constraint: the resource is already on that playlist.
 */
export function isPlaylistResourceAlreadyPresent(error: unknown): boolean {
  const text = playlistErrorText(error).toLowerCase();
  return text.includes('409') || text.includes('duplicate key') || text.includes('23505');
}
