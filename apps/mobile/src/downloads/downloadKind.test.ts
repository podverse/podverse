import { describe, expect, it } from 'vitest';

import { MediumEnum } from '@podverse/helpers/medium';

import { downloadKindFromAddByRssResourceType, downloadKindFromItem } from './downloadKind';

describe('downloadKindFromItem', () => {
  it('treats a missing item as podcast', () => {
    expect(downloadKindFromItem(null)).toBe('podcast');
  });

  it('treats album and artist mediums as music', () => {
    expect(downloadKindFromItem({ channel: { medium_id: MediumEnum.Music } })).toBe('music');
    expect(downloadKindFromItem({ channel: { medium_id: MediumEnum.PublisherMusic } })).toBe(
      'music'
    );
  });

  it('treats a podcast medium as podcast', () => {
    expect(downloadKindFromItem({ channel: { medium_id: MediumEnum.Podcast } })).toBe('podcast');
  });
});

describe('downloadKindFromAddByRssResourceType', () => {
  it('maps albums and artists to music', () => {
    expect(downloadKindFromAddByRssResourceType('albums')).toBe('music');
    expect(downloadKindFromAddByRssResourceType('artists')).toBe('music');
  });

  it('maps podcast feeds to podcast', () => {
    expect(downloadKindFromAddByRssResourceType('podcasts')).toBe('podcast');
  });
});
