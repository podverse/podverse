import { describe, expect, it } from 'vitest';

import type { DTOQueue } from '@podverse/helpers/dto';
import { MediumEnum } from '@podverse/helpers/medium';

import { queueForHistoryMove } from './queueForHistoryMove';

const queue = (idText: string, mediumId: number, isActive: boolean): DTOQueue => ({
  id: mediumId,
  id_text: idText,
  is_active_queue: isActive,
  medium_id: mediumId,
});

const queues = [
  queue('queue-av', MediumEnum.AV, true),
  queue('queue-music', MediumEnum.Music, false),
];

describe('queueForHistoryMove', () => {
  it('uses the active queue when skip or finish has no playback medium', () => {
    expect(queueForHistoryMove(queues, queues[0] ?? null, undefined)?.id_text).toBe('queue-av');
  });

  it('uses the podcast queue when the playing medium is podcast, even if music is active', () => {
    const musicActive = [
      queue('queue-av', MediumEnum.AV, false),
      queue('queue-music', MediumEnum.Music, true),
    ];

    expect(
      queueForHistoryMove(musicActive, musicActive[1] ?? null, MediumEnum.Podcast)?.id_text
    ).toBe('queue-av');
  });

  it('uses the music queue when the playing medium is music', () => {
    expect(queueForHistoryMove(queues, queues[0] ?? null, MediumEnum.Music)?.id_text).toBe(
      'queue-music'
    );
  });

  it('returns null when the playback medium has no queue', () => {
    const avOnly = [queue('queue-av', MediumEnum.AV, true)];
    expect(queueForHistoryMove(avOnly, avOnly[0] ?? null, MediumEnum.Music)).toBeNull();
  });
});
