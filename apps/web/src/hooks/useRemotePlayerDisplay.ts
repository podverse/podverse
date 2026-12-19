'use client';

import { useEffect, useMemo, useState } from 'react';

import { useCrossDevicePlaybackSnapshot } from '../contexts/CrossDevicePlayback';
import { useMediaPlayer } from '../contexts/MediaPlayer';
import type { RemotePlayerDisplay } from '../lib/crossDevicePlayback/remotePlayerDisplay';
import { resolveRemotePlayerDisplay } from '../lib/crossDevicePlayback/remotePlayerDisplay';
import { isMediaPlayerStripDecisionReady } from '../utils/mediaPlayer/mediaPlayerBarReady';
import { useRemotePlayerResource } from './useRemotePlayerResource';

export function useRemotePlayerDisplay(): RemotePlayerDisplay | null {
  const role = useCrossDevicePlaybackSnapshot((snapshot) => snapshot.role);
  const displayState = useCrossDevicePlaybackSnapshot((snapshot) => snapshot.displayState);
  return useMemo(() => resolveRemotePlayerDisplay({ role, displayState }), [role, displayState]);
}

/**
 * True when the player bar has something to show: a local item or the remote view, and the
 * chapter/clip strip decision is known. After the bar has appeared once, a later chapter reload
 * does not hide it again.
 */
export function useMediaPlayerBarVisible(): boolean {
  const remote = useRemotePlayerDisplay();
  const remoteResource = useRemotePlayerResource();
  const { mpAddByRSS, mpChannel, mpClip, mpItem, mpItemChapters, mpItemSoundbite } =
    useMediaPlayer();
  const hasContent = !!mpChannel || !!mpAddByRSS || remote !== null;
  const stripDecisionReady = isMediaPlayerStripDecisionReady({
    hasClip: mpClip !== null,
    hasSoundbite: mpItemSoundbite !== null,
    hasFullItem: mpItem !== null,
    hasAddByRSS: mpAddByRSS !== null,
    chaptersKnown: mpItemChapters !== null,
    remoteDisplay: remote !== null,
    remoteResourceStatus: remoteResource.status,
  });
  const [hasShownBar, setHasShownBar] = useState(false);

  useEffect(() => {
    if (!hasContent) {
      setHasShownBar(false);
      return;
    }
    if (stripDecisionReady) {
      setHasShownBar(true);
    }
  }, [hasContent, stripDecisionReady]);

  return hasContent && (stripDecisionReady || hasShownBar);
}
