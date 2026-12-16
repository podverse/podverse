export type AutoDownloadSurface = 'podcast_toggle' | 'settings_toggle' | 'album_artist_row';

export type AutoDownloadPressResult = 'run' | 'login' | 'wait' | 'membership' | 'placeholder';

/**
 * What an auto-download press may do before it writes.
 * Signed out asks for an account.
 * A signed-in press waits while the account snapshot is still loading, so that
 * window does not open a sign-in dialog.
 * The album and artist row explains that auto-download is not available yet and writes nothing.
 * Podcast settings and the Downloads settings toggles run when auto-download is allowed.
 * A known tier without that allowance opens the membership gate and writes nothing.
 */
export function autoDownloadPressAccess(input: {
  surface: AutoDownloadSurface;
  isSignedIn: boolean;
  isTierKnown: boolean;
  autoDownloadAllowed: boolean;
}): AutoDownloadPressResult {
  if (!input.isSignedIn) {
    return 'login';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  if (!input.autoDownloadAllowed) {
    return 'membership';
  }
  return input.surface === 'album_artist_row' ? 'placeholder' : 'run';
}
