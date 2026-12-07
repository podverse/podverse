import { PLAYBACK_OUTBOX_RESOURCE_KINDS } from './playbackOutbox';
import type { SyncEventLogDetails } from './syncEventLog';

const KNOWN_RESOURCE_KINDS = new Set<string>(PLAYBACK_OUTBOX_RESOURCE_KINDS);

/**
 * Safe context for a failed playback-replay batch.
 *
 * The queue id, how many events were in the batch, and which resource kinds those events used.
 * Resource ids and event payloads stay on the request: a copied error log must not carry them.
 */
export const playbackReplayLogDetails = (params: {
  eventCount: number;
  queueIdText: string;
  resourceKinds: readonly string[];
}): SyncEventLogDetails => {
  const details: SyncEventLogDetails = {};
  const queueIdText = params.queueIdText.trim();
  if (queueIdText.length > 0) {
    details.queue_id_text = queueIdText;
  }
  if (Number.isInteger(params.eventCount) && params.eventCount > 0) {
    details.event_count = String(params.eventCount);
  }

  const kinds = [
    ...new Set(params.resourceKinds.filter((kind) => KNOWN_RESOURCE_KINDS.has(kind))),
  ].sort();
  if (kinds.length > 0) {
    details.resource_kind = kinds.join(', ');
  }

  return details;
};
