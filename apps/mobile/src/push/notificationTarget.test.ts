import { describe, expect, it } from 'vitest';

import {
  APP_ROUTES,
  buildMobileHomePodcastEpisodePath,
  buildMobileHomeScopedPath,
  buildPlaylistPath,
  buildProfilePath,
} from '@podverse/helpers';

import {
  extractNotificationReadTarget,
  extractNotificationTargetPath,
  notificationResponseData,
} from './notificationTarget';

describe('extractNotificationTargetPath', () => {
  it('prefers url when present', () => {
    expect(
      extractNotificationTargetPath({
        id_text: 'pod123',
        type: 'podcast',
        url: 'podverse-next://podcast/override123',
      })
    ).toBe('podverse-next://podcast/override123');
  });

  it('maps valid {type, id_text} payloads onto the Home stack', () => {
    expect(extractNotificationTargetPath({ id_text: 'pod123', type: 'podcast' })).toBe(
      buildMobileHomeScopedPath(APP_ROUTES.PODCAST, 'pod123')
    );
    expect(extractNotificationTargetPath({ id_text: 'ep123', type: 'episode' })).toBe(
      buildMobileHomeScopedPath(APP_ROUTES.EPISODE, 'ep123')
    );
    expect(extractNotificationTargetPath({ id_text: 'clip123', type: 'clip' })).toBe(
      buildMobileHomeScopedPath(APP_ROUTES.CLIP, 'clip123')
    );
    expect(extractNotificationTargetPath({ id_text: 'pl123', type: 'playlist' })).toBe(
      buildPlaylistPath('pl123')
    );
    expect(extractNotificationTargetPath({ id_text: 'user123', type: 'profile' })).toBe(
      buildProfilePath('user123')
    );
  });

  it('builds Home > podcast > episode from item-notification payloads', () => {
    expect(
      extractNotificationTargetPath({
        channelIdText: 'ch-1',
        itemIdText: 'ep-1',
        type: 'new-episode',
      })
    ).toBe(buildMobileHomePodcastEpisodePath('ch-1', 'ep-1'));
  });

  it('builds Home > podcast > episode from livestream payloads', () => {
    expect(
      extractNotificationTargetPath({
        channelIdText: 'ch-live',
        itemIdText: 'live-1',
        type: 'livestream-started',
      })
    ).toBe(buildMobileHomePodcastEpisodePath('ch-live', 'live-1'));
  });

  it('uses explicit link_path payload targets when no content ids apply', () => {
    expect(
      extractNotificationTargetPath({
        category: 'general',
        link_path: '/notifications',
      })
    ).toBe('/notifications');
  });

  it('returns null when a category carries no explicit path', () => {
    expect(extractNotificationTargetPath({ category: 'general' })).toBeNull();
  });

  it('returns null for unknown type', () => {
    expect(extractNotificationTargetPath({ id_text: 'whatever', type: 'unknown' })).toBeNull();
  });

  it('returns null for missing, empty, or whitespace values', () => {
    expect(extractNotificationTargetPath(null)).toBeNull();
    expect(extractNotificationTargetPath(undefined)).toBeNull();
    expect(extractNotificationTargetPath({})).toBeNull();
    expect(extractNotificationTargetPath({ id_text: '', type: 'podcast' })).toBeNull();
    expect(extractNotificationTargetPath({ id_text: 'pod123', type: '' })).toBeNull();
    expect(extractNotificationTargetPath({ id_text: '   ', type: 'podcast' })).toBeNull();
    expect(extractNotificationTargetPath({ id_text: 'pod123', type: '   ' })).toBeNull();
    expect(extractNotificationTargetPath({ url: '   ' })).toBeNull();
  });

  it('returns null for non-string values', () => {
    expect(extractNotificationTargetPath({ id_text: 123, type: 'podcast' })).toBeNull();
    expect(extractNotificationTargetPath({ id_text: 'pod123', type: 123 })).toBeNull();
    expect(extractNotificationTargetPath({ url: 123 })).toBeNull();
  });
});

describe('extractNotificationReadTarget', () => {
  it('returns the item and type, trimming surrounding spaces', () => {
    expect(
      extractNotificationReadTarget({
        itemIdText: 'abcdefghi1',
        type: 'livestream-started',
      })
    ).toEqual({ itemIdText: 'abcdefghi1', type: 'livestream-started' });
    expect(
      extractNotificationReadTarget({
        itemIdText: '  abcdefghi1  ',
        type: '  livestream-started  ',
      })
    ).toEqual({ itemIdText: 'abcdefghi1', type: 'livestream-started' });
  });

  it('returns null for a missing type, a numeric item id, an empty string, or null data', () => {
    expect(extractNotificationReadTarget({ itemIdText: 'abcdefghi1' })).toBeNull();
    expect(
      extractNotificationReadTarget({ itemIdText: 123, type: 'livestream-started' })
    ).toBeNull();
    expect(
      extractNotificationReadTarget({ itemIdText: '', type: 'livestream-started' })
    ).toBeNull();
    expect(extractNotificationReadTarget(null)).toBeNull();
  });
});

describe('notificationResponseData', () => {
  const iosPush = {
    type: 'push',
    payload: {
      aps: { alert: { title: 'Podcasting 2.0', body: 'A new episode' } },
      'gcm.message_id': 'message-1',
      type: 'new-episode',
      itemIdText: 'ep-1',
      channelIdText: 'ch-1',
    },
  };

  it('reads episode ids from an iOS push payload when content data is empty', () => {
    const data = notificationResponseData({}, iosPush);

    expect(extractNotificationTargetPath(data)).toBe(
      buildMobileHomePodcastEpisodePath('ch-1', 'ep-1')
    );
    expect(extractNotificationReadTarget(data)).toEqual({
      itemIdText: 'ep-1',
      type: 'new-episode',
    });
    expect(data).not.toHaveProperty('aps');
    expect(data).not.toHaveProperty('gcm.message_id');
  });

  it('reads a livestream item from an iOS push payload', () => {
    const data = notificationResponseData(
      {},
      {
        type: 'push',
        payload: {
          type: 'livestream-started',
          itemIdText: 'live-1',
          channelIdText: 'ch-live',
        },
      }
    );

    expect(extractNotificationTargetPath(data)).toBe(
      buildMobileHomePodcastEpisodePath('ch-live', 'live-1')
    );
  });

  it('returns no path when neither bag has a destination', () => {
    const data = notificationResponseData({}, { type: 'push', payload: { aps: { alert: 'Hi' } } });

    expect(extractNotificationTargetPath(data)).toBeNull();
    expect(extractNotificationReadTarget(data)).toBeNull();
  });

  it('lets content data win when both bags name a key', () => {
    const data = notificationResponseData(
      { type: 'new-episode', itemIdText: 'ep-local', channelIdText: 'ch-local' },
      iosPush
    );

    expect(extractNotificationTargetPath(data)).toBe(
      buildMobileHomePodcastEpisodePath('ch-local', 'ep-local')
    );
  });

  it('reads Android message data when content data is empty', () => {
    const data = notificationResponseData(
      {},
      {
        type: 'push',
        remoteMessage: {
          data: {
            type: 'new-episode',
            itemIdText: 'ep-1',
            channelIdText: 'ch-1',
          },
        },
      }
    );

    expect(extractNotificationTargetPath(data)).toBe(
      buildMobileHomePodcastEpisodePath('ch-1', 'ep-1')
    );
    expect(extractNotificationReadTarget(data)).toEqual({
      itemIdText: 'ep-1',
      type: 'new-episode',
    });
  });

  it('ignores a payload on a local notification', () => {
    const data = notificationResponseData(
      { type: 'new-episode', itemIdText: 'ep-local' },
      { type: 'timeInterval', payload: { itemIdText: 'ep-remote', channelIdText: 'ch-1' } }
    );

    expect(data.itemIdText).toBe('ep-local');
    expect(data).not.toHaveProperty('channelIdText');
  });
});
