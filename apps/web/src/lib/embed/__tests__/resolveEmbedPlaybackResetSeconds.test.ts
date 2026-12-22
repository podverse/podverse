import { describe, expect, it } from 'vitest';

import {
  makeChannel,
  makeChapter,
  makeClip,
  makeItem,
  makeSoundbite,
} from '../../../test/dtoFixtures';
import type { PlaybackTarget } from '../../playback';
import {
  resolveEmbedPlaybackPauseAtSeconds,
  resolveEmbedPlaybackResetSeconds,
} from '../resolveEmbedPlaybackResetSeconds';

const clip = makeClip({
  id_text: 'clip-1',
  start_time: '12',
  end_time: '42',
});

const soundbite = makeSoundbite({
  id_text: 'sb-1',
  start_time: '30',
  duration: '15',
});

const chapter = makeChapter({
  id_text: 'ch-1',
  start_time: '20',
  end_time: '50',
});

const item = makeItem({ id_text: 'item-1' });
const channel = makeChannel({ id_text: 'channel-1' });

const chapterTarget: PlaybackTarget = {
  kind: 'chapter',
  chapter,
  item,
  channel,
};

const podcastTarget: PlaybackTarget = {
  kind: 'item-podcast',
  item,
  channel,
};

const musicTarget: PlaybackTarget = {
  kind: 'item-music',
  item,
  channel,
  intent: 'explicit_play',
};

describe('resolveEmbedPlaybackResetSeconds', () => {
  it('returns chapter start for chapter playback targets', () => {
    expect(
      resolveEmbedPlaybackResetSeconds({
        activePlaybackTarget: chapterTarget,
        mpClip: null,
        mpItemSoundbite: null,
      })
    ).toBe(20);
  });

  it('returns 0 for clip, soundbite, episode, and track playback targets', () => {
    expect(
      resolveEmbedPlaybackResetSeconds({
        activePlaybackTarget: null,
        mpClip: clip,
        mpItemSoundbite: null,
      })
    ).toBe(0);

    expect(
      resolveEmbedPlaybackResetSeconds({
        activePlaybackTarget: null,
        mpClip: null,
        mpItemSoundbite: soundbite,
      })
    ).toBe(0);

    expect(
      resolveEmbedPlaybackResetSeconds({
        activePlaybackTarget: podcastTarget,
        mpClip: null,
        mpItemSoundbite: null,
      })
    ).toBe(0);
  });
});

describe('resolveEmbedPlaybackPauseAtSeconds', () => {
  it('returns chapter end boundary for chapter playback targets', () => {
    expect(
      resolveEmbedPlaybackPauseAtSeconds({
        activePlaybackTarget: chapterTarget,
        mpClip: null,
        mpItemSoundbite: null,
      })
    ).toBe(51);
  });

  it('returns null for clip, soundbite, and full-item playback targets', () => {
    expect(
      resolveEmbedPlaybackPauseAtSeconds({
        activePlaybackTarget: null,
        mpClip: clip,
        mpItemSoundbite: null,
      })
    ).toBeNull();

    expect(
      resolveEmbedPlaybackPauseAtSeconds({
        activePlaybackTarget: null,
        mpClip: null,
        mpItemSoundbite: soundbite,
      })
    ).toBeNull();

    expect(
      resolveEmbedPlaybackPauseAtSeconds({
        activePlaybackTarget: musicTarget,
        mpClip: null,
        mpItemSoundbite: null,
      })
    ).toBeNull();
  });
});
