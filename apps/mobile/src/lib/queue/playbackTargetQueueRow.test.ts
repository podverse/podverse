import { describe, expect, it } from 'vitest';

import { MediumEnum } from '@podverse/helpers/medium';
import type { PlaybackTarget } from '@podverse/playback-core';

import { fixtureChannel, fixtureItem } from '../../testSupport/dtoFixtures';
import {
  playbackTargetToQueueHomeRow,
  queueMediumIdForPlaybackTarget,
} from './playbackTargetQueueRow';

const addByRssTarget = (mediumId: number | null | undefined): PlaybackTarget => ({
  kind: 'add-by-rss',
  resourceData: {
    feed_url: 'https://example.com/feed.xml',
    guid: 'episode-1',
    title: 'Episode',
    ...(mediumId === undefined ? {} : { medium_id: mediumId }),
  },
});

describe('queueMediumIdForPlaybackTarget', () => {
  it('maps Add by RSS with no medium to the podcast queue', () => {
    expect(queueMediumIdForPlaybackTarget(addByRssTarget(undefined))).toBe(MediumEnum.AV);
    expect(queueMediumIdForPlaybackTarget(addByRssTarget(null))).toBe(MediumEnum.AV);
  });

  it('maps Add by RSS music to the music queue', () => {
    expect(queueMediumIdForPlaybackTarget(addByRssTarget(MediumEnum.Music))).toBe(MediumEnum.Music);
  });
});

describe('playbackTargetToQueueHomeRow', () => {
  it('omits the episode description from the player-only now playing row', () => {
    const target: PlaybackTarget = {
      channel: fixtureChannel({ medium_id: MediumEnum.Podcast, title: 'Test channel' }),
      item: fixtureItem({
        item_description: {
          id: 1,
          item_id: 1,
          preview: 'Tiny description',
          value: '<p>Tiny description</p>',
        },
        title: 'Test episode',
      }),
      kind: 'item-podcast',
    };

    const row = playbackTargetToQueueHomeRow(target);

    expect(row?.title).toBe('Test episode');
    expect(row?.description).toBeNull();
  });

  it('omits the description from an Add by RSS player-only row', () => {
    const target: PlaybackTarget = {
      kind: 'add-by-rss',
      resourceData: {
        description: 'Tiny description',
        item_description: {
          id: 1,
          item_id: 1,
          preview: 'Tiny description',
          value: '<p>Tiny description</p>',
        },
        title: 'Add by RSS episode',
      },
    };

    const row = playbackTargetToQueueHomeRow(target);

    expect(row?.title).toBe('Add by RSS episode');
    expect(row?.description).toBeNull();
  });
});
