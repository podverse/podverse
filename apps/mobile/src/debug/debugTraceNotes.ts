import type { PlaybackTransportState } from '../playback/playbackTransport';
import type { SyncJobBoundEvent } from '../sync/syncQueue';
import { formatDebugTracePlaybackLine, formatDebugTraceSyncLine } from './debugTrace';
import { debugTrace } from './debugTraceRuntime';

/** Sync boundary. Returns before building a line while recording is off. */
export const noteDebugTraceSync = (event: SyncJobBoundEvent): void => {
  if (!debugTrace.isRecording()) {
    return;
  }
  debugTrace.note(
    'sync',
    formatDebugTraceSyncLine(event.phase, event.kind, event.errorCode),
    event.phase === 'failed'
  );
};

/** Transport change only. Playhead ticks and download progress do not come through here. */
export const noteDebugTracePlayback = (
  state: PlaybackTransportState,
  itemId: string | null
): void => {
  if (!debugTrace.isRecording()) {
    return;
  }
  debugTrace.note('playback', formatDebugTracePlaybackLine(state, itemId));
};
