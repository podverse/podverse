'use client';

import { useEffect, useRef } from 'react';

import { useCrossDevicePlaybackSnapshot } from '../../contexts/CrossDevicePlayback';
import { hasDeferredExplicitPlay } from '../../hooks/useMediaPlayerResourceUpdate';
import { useQueueResourcesAbridgedLoad } from '../../hooks/useQueueResourcesAbridgedIndexLoad';
import { useQueueResourcesLoadActive } from '../../hooks/useQueueResourcesLoadActive';
import { isOptimisticQueueHeadPending } from '../../lib/queue/optimisticQueueLeave';
import { shouldRefreshQueueOnVisible } from '../../lib/queue/queueHeadAdoptFreshness';

/**
 * Reloads the account queue when this tab comes back, and reloads saved positions when
 * another device stops being the one playing.
 */
export const QueueResourcesVisibleRefresh: React.FC = () => {
  const queueResourcesLoadActive = useQueueResourcesLoadActive();
  const queueResourcesAbridgedLoad = useQueueResourcesAbridgedLoad();
  const tabHoldsAudio = useCrossDevicePlaybackSnapshot(
    (snapshot) => snapshot.thisTabHoldsAudio || snapshot.claimPending
  );
  const role = useCrossDevicePlaybackSnapshot((snapshot) => snapshot.role);
  const tabHoldsAudioRef = useRef(tabHoldsAudio);
  const lastRefreshAtMsRef = useRef<number | null>(null);
  const loadActiveRef = useRef(queueResourcesLoadActive);
  const loadAbridgedRef = useRef(queueResourcesAbridgedLoad);
  const roleRef = useRef(role);

  useEffect(() => {
    tabHoldsAudioRef.current = tabHoldsAudio;
  }, [tabHoldsAudio]);

  useEffect(() => {
    loadActiveRef.current = queueResourcesLoadActive;
  }, [queueResourcesLoadActive]);

  useEffect(() => {
    loadAbridgedRef.current = queueResourcesAbridgedLoad;
  }, [queueResourcesAbridgedLoad]);

  useEffect(() => {
    const previousRole = roleRef.current;
    roleRef.current = role;
    if (previousRole === 'remote' && role !== 'remote') {
      void loadAbridgedRef.current();
      if (role === 'idle' && !hasDeferredExplicitPlay() && !isOptimisticQueueHeadPending()) {
        void loadActiveRef.current(undefined, undefined, { advanceAutoQueue: false });
      }
    }
  }, [role]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      const nowMs = Date.now();
      if (
        !shouldRefreshQueueOnVisible({
          explicitPlayPending: hasDeferredExplicitPlay(),
          lastRefreshAtMs: lastRefreshAtMsRef.current,
          nowMs,
          optimisticHeadPending: isOptimisticQueueHeadPending(),
          tabHoldsAudio: tabHoldsAudioRef.current,
        })
      ) {
        return;
      }
      lastRefreshAtMsRef.current = nowMs;
      void loadActiveRef.current(undefined, undefined, { advanceAutoQueue: false });
      void loadAbridgedRef.current();
    };

    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return null;
};
