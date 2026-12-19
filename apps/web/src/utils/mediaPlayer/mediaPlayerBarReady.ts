import type { RemotePlayerResourceState } from '../../lib/crossDevicePlayback/remotePlayerResourceStore';

export type MediaPlayerStripDecisionInput = {
  hasClip: boolean;
  hasSoundbite: boolean;
  hasFullItem: boolean;
  hasAddByRSS: boolean;
  chaptersKnown: boolean;
  remoteDisplay: boolean;
  remoteResourceStatus: RemotePlayerResourceState['status'];
};

/**
 * True when the chapter, clip, or soundbite strip can be decided. The mini player stays hidden
 * until this is true on first appearance, so the strip and the bar paint together.
 *
 * A clip or soundbite title is already on the player when those objects exist. A full item or
 * Add by RSS item waits until chapters are a list, including an empty list. The remote bar
 * waits until that tab's resource load settles.
 */
export function isMediaPlayerStripDecisionReady(input: MediaPlayerStripDecisionInput): boolean {
  if (input.remoteDisplay) {
    return input.remoteResourceStatus === 'ready' || input.remoteResourceStatus === 'missing';
  }
  if (input.hasClip || input.hasSoundbite) {
    return true;
  }
  if (input.hasFullItem || input.hasAddByRSS) {
    return input.chaptersKnown;
  }
  return true;
}
