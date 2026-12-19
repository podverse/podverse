export type AutoDownloadSurface = 'podcast_toggle' | 'settings_toggle' | 'album_artist_row';

export type AutoDownloadPressResult = 'run';

/**
 * Auto download is device-local and anonymous. A press always writes. Instant silent-push
 * wakes stay membership-only and are registered separately.
 */
export function autoDownloadPressAccess(_input: {
  surface: AutoDownloadSurface;
  isSignedIn: boolean;
  isTierKnown: boolean;
  autoDownloadAllowed: boolean;
}): AutoDownloadPressResult {
  return 'run';
}
