import { describe, expect, it } from 'vitest';

import type {
  AddByRSSResourceData,
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
  QueueResourcesAbridgedIndex,
} from '@podverse/helpers';
import { getAddByRSSHashId, MediumEnum } from '@podverse/helpers';

import type { PlaybackLoadRequest } from '../playbackLoadRequest.js';
import { resolvePlaybackLoadDecision } from '../resolvePlaybackLoadDecision.js';

const emptyAbridged: QueueResourcesAbridgedIndex = {
  add_by_rss_resource_datas: {},
  clips: {},
  item_soundbites: {},
  items: {},
};

const channel = (mediumId: number): DTOChannel =>
  // The policy only reads `medium_id` through typed targets in future phases.
  Object.assign(Object.create(null), {
    has_value_time_splits: false,
    id: 1,
    id_text: 'channel-1',
    medium_id: mediumId,
    podcast_guid: null,
    slug: null,
    sortable_title: 'test channel',
    title: 'Test channel',
  });

const item = (id: number): DTOItem =>
  // The policy reads only `id`; the full DTO has many unrelated nested fields.
  Object.assign(Object.create(null), {
    channel_id: 1,
    id,
    id_text: `item-${id}`,
    item_about: {},
    item_chat: {},
    item_content_links: [],
    item_enclosures: [],
    item_flag_status_id: 1,
    item_fundings: [],
    item_images: [],
    item_license: {},
    item_location: {},
    item_persons: [],
    item_season: {},
    item_social_interacts: [],
    item_soundbites: [],
    item_transcripts: [],
    item_txts: [],
    item_values: [],
    title: `Item ${id}`,
  });

const clip = ({ endTime, startTime }: { endTime?: string; startTime?: string }): DTOClip =>
  Object.assign(Object.create(null), {
    account: {},
    id: 10,
    id_text: 'clip-10',
    item: item(1),
    item_id: '1',
    sharable_status: {},
    start_time: startTime ?? '0',
    end_time: endTime,
  });

const soundbite = ({
  duration,
  startTime,
}: {
  duration: string;
  startTime: string;
}): DTOItemSoundbite => ({
  duration,
  id: 20,
  id_text: 'soundbite-20',
  item_id: 1,
  start_time: startTime,
});

const chapter = ({
  endTime,
  startTime,
}: {
  endTime?: string;
  startTime: string;
}): DTOItemChapter => ({
  data_hash: 'hash',
  id: 30,
  id_text: 'chapter-30',
  item_chapters_feed_id: 1,
  start_time: startTime,
  table_of_contents: false,
  end_time: endTime,
});

describe('resolvePlaybackLoadDecision', () => {
  it('clip: seeks to start_time and pauses one second after end_time', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            clip: clip({ endTime: '30', startTime: '5' }),
            item: item(1),
            kind: 'clip',
          },
        },
        { abridged: emptyAbridged }
      )
    ).toEqual({
      initialSeekSeconds: 5,
      pauseAtSeconds: 31,
      reason: 'clip-start',
      shouldAutoPlay: true,
      shouldClearAutoQueue: true,
      listenSession: 'start',
    });
  });

  it('clip: invalid start_time resolves to 0 and missing end_time means no pause', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            clip: clip({ startTime: 'NaN' }),
            item: item(1),
            kind: 'clip',
          },
        },
        { abridged: emptyAbridged }
      )
    ).toEqual({
      initialSeekSeconds: 0,
      pauseAtSeconds: undefined,
      reason: 'clip-start',
      shouldAutoPlay: true,
      shouldClearAutoQueue: true,
      listenSession: 'start',
    });
  });

  it('soundbite: seeks to start_time and pauses one second after start plus duration', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            item: item(1),
            kind: 'soundbite',
            soundbite: soundbite({ duration: '20', startTime: '10' }),
          },
        },
        { abridged: emptyAbridged }
      )
    ).toMatchObject({
      initialSeekSeconds: 10,
      pauseAtSeconds: 31,
      reason: 'soundbite-start',
    });
  });

  it('clip: queue abridged p near end clamps when no explicit override', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            clip: clip({ endTime: '60', startTime: '0' }),
            item: item(1),
            kind: 'clip',
          },
        },
        {
          abridged: {
            ...emptyAbridged,
            clips: { 10: { p: '58', d: '60' } },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      pauseAtSeconds: 61,
      reason: 'clip-start',
    });
  });

  it('clip: explicit playback seconds win over abridged queue row', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 42,
          target: {
            channel: channel(MediumEnum.Podcast),
            clip: clip({ endTime: '60', startTime: '0' }),
            item: item(1),
            kind: 'clip',
          },
        },
        {
          abridged: {
            ...emptyAbridged,
            clips: { 10: { p: '58', d: '60' } },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 42,
      reason: 'clip-start',
    });
  });

  it('soundbite: queue abridged p near end clamps when no explicit override', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            item: item(1),
            kind: 'soundbite',
            soundbite: soundbite({ duration: '15', startTime: '0' }),
          },
        },
        {
          abridged: {
            ...emptyAbridged,
            item_soundbites: { 20: { p: '14', d: '15' } },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      pauseAtSeconds: 16,
      reason: 'soundbite-start',
    });
  });

  it('chapter: seeks to start_time and pauses one second after end_time when present', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            chapter: chapter({ endTime: '44', startTime: '12' }),
            item: item(1),
            kind: 'chapter',
          },
        },
        { abridged: emptyAbridged }
      )
    ).toMatchObject({
      initialSeekSeconds: 12,
      pauseAtSeconds: 45,
      reason: 'chapter-start',
    });
  });

  it('item-podcast: resumes from abridged mid-track position', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            item: item(100),
            kind: 'item-podcast',
          },
        },
        { abridged: { ...emptyAbridged, items: { 100: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 30,
      pauseAtSeconds: undefined,
      reason: 'item-podcast-resume',
    });
  });

  it('item-podcast: resumes a near-end abridged position', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Podcast),
            item: item(100),
            kind: 'item-podcast',
          },
        },
        { abridged: { ...emptyAbridged, items: { 100: { d: '100', p: '95' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 95,
      reason: 'item-podcast-resume',
    });
  });

  it('item-video: explicit playback seconds below near-end resume without clamp', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 42,
          target: {
            channel: channel(MediumEnum.Video),
            item: item(200),
            kind: 'item-video',
          },
        },
        { abridged: { ...emptyAbridged, items: { 200: { d: '100', p: '95' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 42,
      reason: 'item-video-resume',
    });
  });

  it('item-video: keeps explicit playback seconds within the last few seconds', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 96,
          mediaFileDurationHintSeconds: 100,
          target: {
            channel: channel(MediumEnum.Video),
            item: item(200),
            kind: 'item-video',
          },
        },
        { abridged: { ...emptyAbridged, items: { 200: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 96,
      reason: 'item-video-resume',
    });
  });

  it('item-video: uses duration hint when abridged duration is absent', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          mediaFileDurationHintSeconds: 100,
          target: {
            channel: channel(MediumEnum.Video),
            item: item(200),
            kind: 'item-video',
          },
        },
        { abridged: { ...emptyAbridged, items: { 200: { d: '', p: '95' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 95,
      reason: 'item-video-resume',
    });
  });

  it('item-music session_restore: uses snapshot explicit seconds over abridged p', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 45,
          mediaFileDurationHintSeconds: 100,
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'session_restore',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 45,
      reason: 'item-music-session-restore',
      shouldClearAutoQueue: false,
      listenSession: 'start',
    });
  });

  it('item-music session_restore: resumes a near-end abridged position', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'session_restore',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '95' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 95,
      reason: 'item-music-session-restore',
    });
  });

  it('item-music session_restore: keeps explicit seconds in the last few seconds', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 96,
          mediaFileDurationHintSeconds: 100,
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'session_restore',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 96,
      reason: 'item-music-session-restore',
    });
  });

  it('item-music session_restore: explicit 0 does not fall back to abridged p', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 0,
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'session_restore',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '99' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      reason: 'item-music-session-restore',
    });
  });

  it('item-music explicit_play: starts at 0 and clears AutoQueue', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'explicit_play',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      reason: 'item-music-explicit',
      shouldClearAutoQueue: true,
      listenSession: 'start',
    });
  });

  it('item-music fresh_transition: starts at 0 and preserves AutoQueue', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          target: {
            channel: channel(MediumEnum.Music),
            intent: 'fresh_transition',
            item: item(300),
            kind: 'item-music',
          },
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      reason: 'item-music-fresh-transition',
      shouldClearAutoQueue: false,
    });
  });

  it('item-music unknown future intent: safely behaves as fresh_transition', () => {
    const futureTarget: PlaybackLoadRequest['target'] = Object.assign(Object.create(null), {
      channel: channel(MediumEnum.Music),
      intent: 'future_intent',
      item: item(300),
      kind: 'item-music',
    });

    expect(
      resolvePlaybackLoadDecision(
        {
          target: futureTarget,
        },
        { abridged: { ...emptyAbridged, items: { 300: { d: '100', p: '30' } } } }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      reason: 'item-music-fresh-transition',
      shouldClearAutoQueue: false,
    });
  });

  it('add-by-rss: resumes from string playback_position and skips server stat tracking', () => {
    const resourceData: AddByRSSResourceData = { playback_position: '120.5' };

    expect(
      resolvePlaybackLoadDecision(
        { target: { kind: 'add-by-rss', resourceData } },
        { abridged: emptyAbridged }
      )
    ).toMatchObject({
      initialSeekSeconds: 120.5,
      reason: 'add-by-rss-resume',
      listenSession: 'none',
    });
  });

  it('add-by-rss: invalid playback_position starts fresh', () => {
    const resourceData: AddByRSSResourceData = { playback_position: 'NaN' };

    expect(
      resolvePlaybackLoadDecision(
        { target: { kind: 'add-by-rss', resourceData } },
        { abridged: emptyAbridged }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      reason: 'add-by-rss-fresh',
      listenSession: 'none',
    });
  });

  it('add-by-rss: resumes from the abridged account row when the feed stamp is 0', () => {
    const resourceData: AddByRSSResourceData = {
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-1',
      playback_position: '0',
    };
    const hashId = getAddByRSSHashId(resourceData);

    expect(
      resolvePlaybackLoadDecision(
        { target: { kind: 'add-by-rss', resourceData } },
        {
          abridged: {
            ...emptyAbridged,
            add_by_rss_resource_datas: {
              [hashId]: { d: '1800', p: '400' },
            },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 400,
      reason: 'add-by-rss-resume',
    });
  });

  it('add-by-rss: explicit seconds win over the abridged account row', () => {
    const resourceData: AddByRSSResourceData = {
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-1',
      playback_position: '0',
    };
    const hashId = getAddByRSSHashId(resourceData);

    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 90,
          target: { kind: 'add-by-rss', resourceData },
        },
        {
          abridged: {
            ...emptyAbridged,
            add_by_rss_resource_datas: {
              [hashId]: { d: '1800', p: '400' },
            },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 90,
      reason: 'add-by-rss-resume',
    });
  });

  it('add-by-rss: a huge stored duration does not clamp a seconds position to 0', () => {
    const resourceData: AddByRSSResourceData = {
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-1',
    };
    const hashId = getAddByRSSHashId(resourceData);

    expect(
      resolvePlaybackLoadDecision(
        { target: { kind: 'add-by-rss', resourceData } },
        {
          abridged: {
            ...emptyAbridged,
            add_by_rss_resource_datas: {
              [hashId]: { d: '1926000', p: '400' },
            },
          },
        }
      )
    ).toMatchObject({
      initialSeekSeconds: 400,
      reason: 'add-by-rss-resume',
    });
  });

  it('livestream: starts at 0 regardless of explicit override', () => {
    expect(
      resolvePlaybackLoadDecision(
        {
          explicitPlaybackSeconds: 120,
          target: {
            channel: channel(MediumEnum.Podcast),
            item: item(400),
            kind: 'livestream',
          },
        },
        { abridged: emptyAbridged }
      )
    ).toMatchObject({
      initialSeekSeconds: 0,
      pauseAtSeconds: undefined,
      reason: 'livestream',
      listenSession: 'none',
    });
  });
});
