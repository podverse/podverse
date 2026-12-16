/**
 * Podcast, album, artist, and full-player subscribe presses share this decision.
 * Signed out, the local write is the subscription.
 * Signed in with an unknown tier, the follow runs and the local write waits until it sticks.
 * A known allowed tier does the same. A known denial opens the gate and writes nothing.
 */
export function subscribeSyncAccess(input: {
  isSignedIn: boolean;
  isTierKnown: boolean;
  subscribeSyncAllowed: boolean;
}): 'local' | 'wait' | 'sync' | 'gate' {
  if (!input.isSignedIn) {
    return 'local';
  }
  if (!input.isTierKnown) {
    return 'wait';
  }
  return input.subscribeSyncAllowed ? 'sync' : 'gate';
}
