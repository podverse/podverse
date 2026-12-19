import { describe, expect, it } from 'vitest';

import { MediumEnum } from '@podverse/helpers/medium';
import type { PlaybackTarget } from '@podverse/playback-core';

import { queueMediumIdForPlaybackTarget } from './playbackTargetQueueRow';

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
