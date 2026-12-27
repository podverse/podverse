import type { CrossDevicePlaybackSnapshot } from './crossDevicePlaybackStore';

/**
 * Whether a playback command addressed to this session should run on this tab.
 *
 * A command can arrive while this tab's own claim publish is still in flight: the server writes
 * and broadcasts the new state before returning the publish response that confirms the claim.
 * The tab already owns playback once it holds the audio or has a claim pending from playing media.
 */
export function canRunRemotePlaybackCommand(
  snapshot: Pick<
    CrossDevicePlaybackSnapshot,
    'thisTabHoldsAudio' | 'claimPending' | 'mediaElementPlaying'
  >
): boolean {
  return snapshot.thisTabHoldsAudio || (snapshot.claimPending && snapshot.mediaElementPlaying);
}
