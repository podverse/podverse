export type PlaylistDetailPress = 'follow' | 'edit' | 'reorder';

export type PlaylistDetailPressResult = 'run' | 'login' | 'wait' | 'membership';

/**
 * What a playlist-detail header press may do before it writes or navigates.
 * Follow is an account action. Edit and reorder need a valid membership.
 * An unknown tier waits for the request, which reports the server's answer.
 */
export function playlistDetailPressAccess(input: {
  press: PlaylistDetailPress;
  isSignedIn: boolean;
  isTierKnown: boolean;
  followAllowed: boolean;
  hasValidMembership: boolean;
}): PlaylistDetailPressResult {
  if (!input.isSignedIn) {
    return 'login';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  if (input.press === 'follow') {
    return input.followAllowed ? 'run' : 'membership';
  }
  return input.hasValidMembership ? 'run' : 'membership';
}
