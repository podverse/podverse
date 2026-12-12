import { describe, expect, it } from 'vitest';

import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';

import { savedAddByRssPlaybackSeconds } from './savedQueueProgress';

const index = (): QueueResourcesAbridgedIndex => ({
  add_by_rss_resource_datas: {
    'hash-a': { d: '1800', p: '400' },
    'hash-b': { d: '1800', p: '90' },
    'hash-zero': { d: '1800', p: '0' },
  },
  clips: {},
  item_soundbites: {},
  items: {},
});

describe('savedAddByRssPlaybackSeconds', () => {
  it('returns the greatest saved position across hashes', () => {
    expect(savedAddByRssPlaybackSeconds(index(), ['hash-b', 'hash-a'])).toBe(400);
  });

  it('returns null when every saved position is zero or missing', () => {
    expect(savedAddByRssPlaybackSeconds(index(), ['hash-zero', 'missing'])).toBeNull();
  });
});
