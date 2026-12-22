import { describe, expect, it } from 'vitest';

import { MediumEnum } from '@podverse/helpers';

import type { FeedObject } from '../../types/partytime.js';
import { Phase4Medium } from '../../types/partytime.js';
import {
  compatChannelPodrollRemoteItemDtos,
  compatChannelPublisherRemoteItemDtos,
  compatChannelRemoteItemDtos,
} from './channel.js';

const FEED_GUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

function feed(overrides: Partial<FeedObject> = {}): FeedObject {
  return {
    title: 'Album',
    explicit: false,
    link: 'https://example.com',
    items: [],
    ...overrides,
  };
}

const longItem = {
  feedGuid: 'a'.repeat(37),
  feedUrl: 'https://artist.example/feed',
  itemGuid: 'b'.repeat(2084),
  title: 'c'.repeat(256),
  medium: Phase4Medium.Music,
};

const longDto = {
  feed_guid: 'a'.repeat(36),
  feed_url: 'https://artist.example/feed',
  item_guid: 'b'.repeat(2083),
  title: 'c'.repeat(255),
  medium_id: MediumEnum.Music,
};

describe('remote item field mapping', () => {
  it.each([
    {
      surface: 'podroll',
      parsedFeed: feed({ podroll: [longItem] }),
      map: (parsedFeed: FeedObject) => compatChannelPodrollRemoteItemDtos(parsedFeed),
    },
    {
      surface: 'channel remote item',
      parsedFeed: feed({ podcastRemoteItems: [longItem] }),
      map: (parsedFeed: FeedObject) => compatChannelRemoteItemDtos(parsedFeed),
    },
    {
      surface: 'publisher claim',
      parsedFeed: feed({ podcastPublisher: longItem }),
      map: (parsedFeed: FeedObject) => compatChannelPublisherRemoteItemDtos(parsedFeed),
    },
  ])('slices a $surface to the stored field limits', ({ map, parsedFeed }) => {
    expect(map(parsedFeed)).toEqual([longDto]);
  });
});

describe('compatChannelPodrollRemoteItemDtos', () => {
  it('keeps a row when the feed url is not http', () => {
    expect(
      compatChannelPodrollRemoteItemDtos(
        feed({
          podroll: [{ feedGuid: FEED_GUID, feedUrl: 'not-a-url', title: 'Artist' }],
        })
      )
    ).toEqual([
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: 'Artist',
        medium_id: null,
      },
    ]);
  });

  it('omits an entry with an empty feed guid', () => {
    expect(
      compatChannelPodrollRemoteItemDtos(feed({ podroll: [{ feedGuid: '', title: 'Empty' }] }))
    ).toEqual([]);
  });

  it('keeps two entries that share a feed guid in feed order', () => {
    expect(
      compatChannelPodrollRemoteItemDtos(
        feed({
          podroll: [
            { feedGuid: FEED_GUID, title: 'First' },
            { feedGuid: FEED_GUID, title: 'Second' },
          ],
        })
      )
    ).toEqual([
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: 'First',
        medium_id: null,
      },
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: 'Second',
        medium_id: null,
      },
    ]);
  });

  it('maps an unknown medium to podcast', () => {
    expect(
      compatChannelPodrollRemoteItemDtos(
        Object.assign(Object.create(null), feed(), {
          podroll: [
            {
              feedGuid: FEED_GUID,
              // A parsed feed can name a medium the enum does not list.
              medium: 'nope',
            },
          ],
        })
      )
    ).toEqual([
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: null,
        medium_id: MediumEnum.Podcast,
      },
    ]);
  });
});

describe('compatChannelRemoteItemDtos', () => {
  it('keeps two entries that share a feed guid in feed order', () => {
    expect(
      compatChannelRemoteItemDtos(
        feed({
          podcastRemoteItems: [
            { feedGuid: FEED_GUID, title: 'First' },
            { feedGuid: FEED_GUID, title: 'Second' },
          ],
        })
      )
    ).toEqual([
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: 'First',
        medium_id: null,
      },
      {
        feed_guid: FEED_GUID,
        feed_url: null,
        item_guid: null,
        title: 'Second',
        medium_id: null,
      },
    ]);
  });
});
