export type PlaylistWrite = 'create' | 'edit' | 'add' | 'remove' | 'delete';

/**
 * What a playlist write may do before it sends.
 * Remove and delete always run.
 * Create, edit, and add ask for an account when signed out.
 * An unknown tier sends the write, which reports the server's answer.
 * A known tier with a valid membership sends the write.
 * A known tier without one opens the membership gate and sends nothing.
 */
export function playlistWriteAccess(input: {
  write: PlaylistWrite;
  isSignedIn: boolean;
  isTierKnown: boolean;
  hasValidMembership: boolean;
}): 'run' | 'login' | 'wait' | 'membership' {
  if (input.write === 'remove' || input.write === 'delete') {
    return 'run';
  }
  if (!input.isSignedIn) {
    return 'login';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  return input.hasValidMembership ? 'run' : 'membership';
}
