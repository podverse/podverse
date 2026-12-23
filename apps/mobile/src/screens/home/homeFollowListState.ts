export type HomeFollowMediaType = 'people' | 'playlists' | 'users';

/**
 * The People follow list filters locally. Search only appears when there are rows to narrow, so
 * an empty People list does not offer a field with nothing behind it.
 */
export function shouldShowHomeFollowSearch(params: {
  isAuthenticated: boolean;
  mediaType: HomeFollowMediaType;
  rowCount: number;
}): boolean {
  return params.mediaType === 'people' && params.isAuthenticated && params.rowCount > 0;
}
