import { describe, expect, it } from 'vitest';

import type { DTOItemChapter } from '@podverse/helpers/dto';

import {
  fixtureChannel,
  fixtureChapter,
  fixtureClip,
  fixtureItem,
  fixtureSoundbite,
} from '../testSupport/dtoFixtures';
import {
  resolveNowPlayingSegment,
  resolveRemoteNowPlayingSegment,
  soundbiteEndTime,
} from './nowPlayingSegment';

const channel = fixtureChannel({ id: 1, id_text: 'ch', medium_id: 1, title: 'Channel' });
const item = fixtureItem({ id: 1, id_text: 'it', title: 'Episode' });

const chapter = (over: Partial<DTOItemChapter>): DTOItemChapter =>
  fixtureChapter({
    end_time: '60',
    id: 1,
    id_text: 'c1',
    start_time: '0',
    table_of_contents: true,
    title: 'Chapter one',
    ...over,
  });

describe('resolveNowPlayingSegment', () => {
  it('has nothing to say when nothing is playing', () => {
    expect(resolveNowPlayingSegment({ chapters: [], positionSeconds: 0, target: null })).toBeNull();
  });

  it('names the clip that is playing', () => {
    const clip = fixtureClip({
      end_time: '40',
      id: 1,
      id_text: 'cl',
      item,
      start_time: '12',
      title: 'Best bit',
    });
    expect(
      resolveNowPlayingSegment({
        chapters: [],
        positionSeconds: 12,
        target: { channel, clip, item, kind: 'clip' },
      })
    ).toEqual({
      endTime: '40',
      kind: 'clip',
      startTime: '12',
      title: 'Best bit',
      webUrl: null,
    });
  });

  it('names the chapter target when the finger is up', () => {
    const playing = chapter({
      end_time: '30',
      id: 1,
      id_text: 'c1',
      start_time: '0',
      title: 'Intro',
    });
    expect(
      resolveNowPlayingSegment({
        chapters: [
          playing,
          chapter({ end_time: '90', id: 2, id_text: 'c2', start_time: '30', title: 'Interview' }),
        ],
        positionSeconds: 10,
        target: { channel, chapter: playing, item, kind: 'chapter' },
      })
    ).toEqual({
      endTime: '30',
      kind: 'chapter',
      startTime: '0',
      title: 'Intro',
      webUrl: null,
    });
  });

  it('carries a chapter web_url when it is an http(s) URL', () => {
    const playing = chapter({
      end_time: '30',
      id: 1,
      id_text: 'c1',
      start_time: '0',
      title: 'Intro',
      web_url: 'https://example.com/intro',
    });
    expect(
      resolveNowPlayingSegment({
        chapters: [playing],
        positionSeconds: 10,
        target: { channel, chapter: playing, item, kind: 'chapter' },
      })
    ).toEqual({
      endTime: '30',
      kind: 'chapter',
      startTime: '0',
      title: 'Intro',
      webUrl: 'https://example.com/intro',
    });
  });

  it('drops a chapter web_url that is not http(s)', () => {
    const playing = chapter({
      end_time: '30',
      id: 1,
      id_text: 'c1',
      start_time: '0',
      title: 'Intro',
      web_url: 'javascript:alert(1)',
    });
    expect(
      resolveNowPlayingSegment({
        chapters: [playing],
        positionSeconds: 10,
        target: { channel, chapter: playing, item, kind: 'chapter' },
      })
    ).toEqual({
      endTime: '30',
      kind: 'chapter',
      startTime: '0',
      title: 'Intro',
      webUrl: null,
    });
  });

  it('follows a scrub preview even while the engine playhead stays put', () => {
    const chapters = [
      chapter({ end_time: '30', id: 1, id_text: 'c1', start_time: '0', title: 'Intro' }),
      chapter({ end_time: '90', id: 2, id_text: 'c2', start_time: '30', title: 'Interview' }),
    ];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 10,
        previewPositionSeconds: 45,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: null,
    });
  });

  it('follows a scrub preview while a chapter target is playing', () => {
    const playing = chapter({
      end_time: '30',
      id: 1,
      id_text: 'c1',
      start_time: '0',
      title: 'Intro',
    });
    const chapters = [
      playing,
      chapter({ end_time: '90', id: 2, id_text: 'c2', start_time: '30', title: 'Interview' }),
    ];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 10,
        previewPositionSeconds: 45,
        target: { channel, chapter: playing, item, kind: 'chapter' },
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: null,
    });
  });

  it('follows the chapter list while a plain episode plays', () => {
    const chapters = [
      chapter({ end_time: '30', id: 1, id_text: 'c1', start_time: '0', title: 'Intro' }),
      chapter({ end_time: '90', id: 2, id_text: 'c2', start_time: '30', title: 'Interview' }),
    ];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 45,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: null,
    });
  });

  it('follows a chapter web_url from the chapter list on a plain episode', () => {
    const chapters = [
      chapter({ end_time: '30', id: 1, id_text: 'c1', start_time: '0', title: 'Intro' }),
      chapter({
        end_time: '90',
        id: 2,
        id_text: 'c2',
        start_time: '30',
        title: 'Interview',
        web_url: 'https://example.com/interview',
      }),
    ];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 45,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: 'https://example.com/interview',
    });
  });

  it('says nothing between chapters or when the episode has none', () => {
    const chapters = [chapter({ end_time: '30', start_time: '0', title: 'Intro' })];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 45,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toBeNull();
    expect(
      resolveNowPlayingSegment({
        chapters: [],
        positionSeconds: 45,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toBeNull();
  });

  it('names an official clip with start plus duration as the end', () => {
    const soundbite = fixtureSoundbite({
      duration: '20',
      id: 1,
      id_text: 'sb',
      item,
      item_id: 1,
      start_time: '30',
      title: 'Host reads the ads',
    });
    expect(
      resolveNowPlayingSegment({
        chapters: [],
        positionSeconds: 35,
        target: { channel, item, kind: 'soundbite', soundbite },
      })
    ).toEqual({
      endTime: '50',
      kind: 'official-clip',
      startTime: '30',
      title: 'Host reads the ads',
      webUrl: null,
    });
  });

  it('skips an untitled chapter rather than showing an empty bar', () => {
    const chapters = [chapter({ end_time: '30', start_time: '0', title: '' })];
    expect(
      resolveNowPlayingSegment({
        chapters,
        positionSeconds: 10,
        target: { channel, item, kind: 'item-podcast' },
      })
    ).toBeNull();
  });
});

describe('resolveRemoteNowPlayingSegment', () => {
  const chapters = [
    chapter({ end_time: '30', id: 1, id_text: 'c1', start_time: '0', title: 'Intro' }),
    chapter({
      end_time: '90',
      id: 2,
      id_text: 'c2',
      start_time: '30',
      title: 'Interview',
      web_url: 'https://example.com/interview',
    }),
  ];

  it('names the chapter at the position for an item, and the preview wins', () => {
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: 10,
        refKind: 'item',
      })
    ).toEqual({
      endTime: '30',
      kind: 'chapter',
      startTime: '0',
      title: 'Intro',
      webUrl: null,
    });
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: 10,
        previewPositionSeconds: 45,
        refKind: 'item',
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: 'https://example.com/interview',
    });
  });

  it('names the chapter the same way for an Add by RSS item', () => {
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: 45,
        refKind: 'add_by_rss',
      })
    ).toEqual({
      endTime: '90',
      kind: 'chapter',
      startTime: '30',
      title: 'Interview',
      webUrl: 'https://example.com/interview',
    });
  });

  it('names nothing for a clip or a soundbite even when chapters are loaded', () => {
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: 10,
        refKind: 'clip',
      })
    ).toBeNull();
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: 10,
        refKind: 'soundbite',
      })
    ).toBeNull();
  });

  it('names nothing for a live item, or when the position and preview are both unknown', () => {
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: true,
        positionSeconds: 10,
        refKind: 'item',
      })
    ).toBeNull();
    expect(
      resolveRemoteNowPlayingSegment({
        chapters,
        isLive: false,
        positionSeconds: null,
        refKind: 'item',
      })
    ).toBeNull();
  });
});

describe('soundbiteEndTime', () => {
  it('adds duration to start', () => {
    expect(soundbiteEndTime('30', '20')).toBe('50');
  });

  it('returns nothing when either value is not a number', () => {
    expect(soundbiteEndTime('30', 'nope')).toBeNull();
  });
});
