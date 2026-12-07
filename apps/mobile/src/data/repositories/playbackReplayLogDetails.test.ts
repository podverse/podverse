import { describe, expect, it } from 'vitest';

import { playbackReplayLogDetails } from './playbackReplayLogDetails';

describe('playbackReplayLogDetails', () => {
  it('keeps the queue id, the event count, and the known resource kinds', () => {
    expect(
      playbackReplayLogDetails({
        eventCount: 3,
        queueIdText: ' queue-1 ',
        resourceKinds: ['item', 'add_by_rss', 'item', 'listener@example.com'],
      })
    ).toEqual({
      event_count: '3',
      queue_id_text: 'queue-1',
      resource_kind: 'add_by_rss, item',
    });
  });

  it('returns nothing when the batch has no safe fields', () => {
    expect(
      playbackReplayLogDetails({
        eventCount: 0,
        queueIdText: '   ',
        resourceKinds: ['listener@example.com'],
      })
    ).toEqual({});
  });
});
