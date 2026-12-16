/**
 * Sign-in keeps or replaces the on-device resume based on whether this account can sync
 * the queue. Both answers are true only when that sync is allowed.
 */

type LastPlaybackSignInInput = {
  queueSyncAllowed: boolean;
};

/** True when sign-in drops `pv_mobile_last_playback` and the account queue takes over. */
export function shouldClearLastPlaybackOnSignIn(input: LastPlaybackSignInInput): boolean {
  return input.queueSyncAllowed;
}

/** True when an empty player loads the account queue head. */
export function shouldAdoptAccountQueueHead(input: LastPlaybackSignInInput): boolean {
  return input.queueSyncAllowed;
}
