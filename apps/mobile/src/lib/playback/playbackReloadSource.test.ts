import { describe, expect, it } from 'vitest';

import type { DTOChannel, DTOItem, DTOLiveItem } from '@podverse/helpers/dto';
import { LiveItemStatusEnum } from '@podverse/helpers/dto';
import { MediumEnum } from '@podverse/helpers/medium';
import type { PlaybackTarget } from '@podverse/playback-core';

import { playbackReloadSource, resolveItemPlaybackStart } from './buildPlaybackTarget';
import { mediaEngineSourceMetaFromTarget } from './mediaEngineSourceMeta';

const channel = (mediumId: MediumEnum, title: string): DTOChannel => ({
  feed_id: 0,
  has_value_time_splits: false,
  id: 1,
  id_text: 'channel-1',
  medium_id: mediumId,
  podcast_guid: null,
  slug: null,
  sortable_title: null,
  title,
});

const item = (idText: string, title: string): DTOItem => ({
  channel_id: 1,
  id: 2,
  id_text: idText,
  item_about: { id: 1, item_id: 2 },
  item_chat: { id: 1, item_id: 2, server: '' },
  item_content_links: [],
  item_enclosures: [],
  item_flag_status_id: 0,
  item_fundings: [],
  item_images: [],
  item_license: { id: 1, identifier: '', item_id: 2, url: null },
  item_location: { id: 1, item_id: 2, name: null },
  item_persons: [],
  item_season: { channel_season_id: 0, id: 1, item_id: 2, title: null },
  item_social_interacts: [],
  item_soundbites: [],
  item_transcripts: [],
  item_txts: [],
  item_values: [],
  title,
});

const liveItem: DTOLiveItem = {
  id: 1,
  item_id: 2,
  live_item_status: { id: LiveItemStatusEnum.Live },
  live_item_status_id: LiveItemStatusEnum.Live,
  start_time: '2026-01-01T00:00:00.000Z',
};

describe('playbackReloadSource', () => {
  it('omits a start seek when reloading a livestream and keeps its meta', () => {
    const start = resolveItemPlaybackStart({
      channel: channel(MediumEnum.Podcast, 'Show'),
      intent: 'explicit_play',
      item: { ...item('itemABC', 'Live Episode'), live_item: liveItem },
    });

    expect(playbackReloadSource(start.target, 'https://cdn.example/live.m3u8', 40)).toEqual({
      audioProfile: 'spoken',
      meta: mediaEngineSourceMetaFromTarget(start.target, 'js'),
      url: 'https://cdn.example/live.m3u8',
    });
  });

  it('keeps title, subtitle, artwork, and identity when reloading a downloaded file', () => {
    const target: PlaybackTarget = {
      channel: channel(MediumEnum.Podcast, 'Show Title'),
      item: {
        ...item('itemABC', 'Episode Title'),
        item_images: [
          {
            id: 1,
            image_width_size: 200,
            is_resized: true,
            item_id: 2,
            url: 'https://cdn.example/art.jpg',
          },
        ],
      },
      kind: 'item-podcast',
    };

    expect(playbackReloadSource(target, 'file:///downloads/ep.mp3', 40)).toEqual({
      audioProfile: 'spoken',
      initialSeekSeconds: 40,
      meta: {
        albumTitle: null,
        artworkUrl: 'https://cdn.example/art.jpg',
        clipEndSeconds: null,
        clipStartSeconds: null,
        idText: 'itemABC',
        isLive: false,
        kind: 'item',
        origin: 'js',
        queueMedium: 'av',
        subtitle: 'Show Title',
        title: 'Episode Title',
      },
      url: 'file:///downloads/ep.mp3',
    });
  });

  it('omits meta when there is no target to name', () => {
    expect(playbackReloadSource(null, 'file:///downloads/ep.mp3', 12)).toEqual({
      audioProfile: 'spoken',
      initialSeekSeconds: 12,
      url: 'file:///downloads/ep.mp3',
    });
  });
});
