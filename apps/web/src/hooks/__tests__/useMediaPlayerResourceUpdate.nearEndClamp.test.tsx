/**
 * Pins resume positions for playback loads routed through
 * `resolvePlaybackLoadDecision` + `useMediaPlayerResourceUpdate`.
 *
 * An episode keeps a position in the last few seconds. A clip or soundbite
 * starts over when its saved place is in that window.
 *
 * Matrix reference:
 * [MEDIA-PLAYER-DECISION-MATRIX.md](../../components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md)
 * § "Saved position".
 */
import { act, cleanup, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemSoundbite,
  EnclosureSelectedParams,
  QueueResourcesAbridgedIndex,
} from '@podverse/helpers';
import { ACCOUNT_PLAYBACK_STREAM_EVENT, MediumEnum } from '@podverse/helpers';

import { crossDevicePlaybackStore } from '../../lib/crossDevicePlayback/crossDevicePlaybackStore';
import type { PlaybackLoadRequest } from '../../lib/playback';
import { playbackTargetFromStandardLoad, resolvePlaybackLoadDecision } from '../../lib/playback';
import type { MediaPlayerPlaybackLoadInput } from '../useMediaPlayerResourceUpdate';
import {
  hasDeferredExplicitPlay,
  useMediaPlayerResourceUpdate,
} from '../useMediaPlayerResourceUpdate';
import { makeChannel, makeClip, makeItem, makeSoundbite } from './hookDtoFixtures';

const hoisted = vi.hoisted(() => ({
  setMPCurrentTime: vi.fn<(t: number) => void>(),
  setMPItemLabeledItemEnclosures: vi.fn(),
  updateNowPlaying: vi.fn(),
  reqAccountPlaybackSendCommand: vi.fn(() => Promise.resolve()),
  abridgedRef: {
    current: {
      items: {},
      clips: {},
      item_soundbites: {},
      add_by_rss_resource_datas: {},
    },
  },
}));

vi.mock('../../contexts/AddByRSSListContext', () => ({
  useAddByRSSListContext: () => ({
    setAddByRSSListContext: vi.fn(),
  }),
}));

vi.mock('../../contexts/AutoQueue', () => ({
  useAutoQueue: () => ({
    autoQueueConfig: {
      playlist_id_text: null,
      disabled: false,
      random: false,
      repeat: false,
      nextPage: 1,
      shuffleHash: '',
    },
    setAutoQueueConfig: vi.fn(),
    setAutoQueueResources: vi.fn(),
    setAutoQueueActiveRow: vi.fn(),
  }),
}));

vi.mock('../../contexts/MediaPlayer', () => ({
  useMediaPlayer: () => ({
    applyPlaybackLoad: (req: PlaybackLoadRequest) =>
      resolvePlaybackLoadDecision(req, { abridged: hoisted.abridgedRef.current }),
    setActivePlaybackTarget: vi.fn(),
    setPendingPlaybackDecision: vi.fn(),
    setMPAddByRSS: vi.fn(),
    setMPShouldPlay: vi.fn(),
    setMPChannel: vi.fn(),
    setMPClip: vi.fn(),
    setMPItem: vi.fn(),
    setMPItemChapter: vi.fn(),
    setMPItemChapterShouldSeek: vi.fn(),
    setMPItemSoundbite: vi.fn(),
    setMPItemLabeledItemEnclosures: hoisted.setMPItemLabeledItemEnclosures,
    setMPEnclosureSelectedParams: vi.fn(),
    setMPIsPlaying: vi.fn(),
    setMPDuration: vi.fn(),
    mpEnclosureSelectedParams: null,
    mpItem: null,
  }),
}));

vi.mock('../../contexts/MediaPlayerCurrentTime', () => ({
  useMediaPlayerCurrentTime: () => ({
    setMPCurrentTime: hoisted.setMPCurrentTime,
  }),
}));

vi.mock('../../contexts/QueueResourcesAbridgedIndex', () => ({
  useQueueResourcesAbridgedIndex: () => ({
    queueResourcesAbridgedIndex: hoisted.abridgedRef.current,
  }),
}));

vi.mock('../useQueueResourceUpdateNowPlaying', () => ({
  useQueueResourcesUpdateNowPlaying: () => hoisted.updateNowPlaying,
}));

vi.mock('../../factories/apiRequestService', () => ({
  getApiRequestService: () => ({
    reqAccountPlaybackSendCommand: hoisted.reqAccountPlaybackSendCommand,
  }),
}));

const defaultEnclosureParams: EnclosureSelectedParams = {
  type: 'default',
  enclosureRowSelected: null,
  sourceRowSelected: null,
};

const channel = (mediumId: number): DTOChannel => makeChannel({ medium_id: mediumId });

const item = (id: number): DTOItem => makeItem({ id, id_text: `item-${id}` });

const clip = (id: number, clipItem: DTOItem): DTOClip =>
  makeClip({
    id,
    id_text: `clip-${id}`,
    start_time: '0',
    end_time: '60',
    item: clipItem,
  });

const soundbite = (id: number, sbItem: DTOItem): DTOItemSoundbite =>
  makeSoundbite({
    id,
    start_time: '0',
    duration: '15',
    item: sbItem,
  });

type UpdateArgs = MediaPlayerPlaybackLoadInput;

function Probe({ args }: { args: UpdateArgs }) {
  const update = useMediaPlayerResourceUpdate();
  useEffect(() => {
    update(args);
  }, [update, args]);
  return null;
}

function dispatch(
  abridged: QueueResourcesAbridgedIndex,
  args: {
    channel: DTOChannel;
    clip?: DTOClip | null;
    item: DTOItem;
    itemSoundbite?: DTOItemSoundbite | null;
  }
) {
  hoisted.abridgedRef.current = abridged;
  const merged: UpdateArgs = {
    target: playbackTargetFromStandardLoad({
      channel: args.channel,
      clip: args.clip ?? null,
      item: args.item,
      itemChapter: null,
      itemSoundbite: args.itemSoundbite ?? null,
      musicIntent: 'explicit_play',
    }),
    itemChapterShouldSeek: false,
    enclosureSelectedParams: defaultEnclosureParams,
    skipMoveNowPlayingToHistory: false,
    newAutoQueueConfig: {
      playlist_id_text: null,
      disabled: false,
      random: false,
      repeat: false,
      nextPage: 1,
      shuffleHash: '',
    },
    autoQueueShouldClear: false,
  };
  render(<Probe args={merged} />);
}

/** Puts this tab in the remote role: checked in as `session-this` while `session-other` plays. */
function setRoleRemote() {
  crossDevicePlaybackStore.reset({ accountId: 1, enabled: true });
  crossDevicePlaybackStore.applyPresenceResponse(
    { session_id_text: 'session-this', devices: { revision: 1, devices: [] }, state: null },
    Date.now()
  );
  crossDevicePlaybackStore.applyStreamEvent(
    {
      type: ACCOUNT_PLAYBACK_STREAM_EVENT.state,
      data: {
        revision: 1,
        active_session_id_text: 'session-other',
        resource: {
          ref: { kind: 'item', item_id_text: 'item-20' },
          medium: MediumEnum.Podcast,
          title: 'Other item',
          channel_title: 'Other channel',
          image_url: null,
        },
        status: 'playing',
        is_live: false,
        position_seconds: 10,
        duration_seconds: 600,
        rate: 1,
        updated_at_ms: 0,
        sent_at_ms: 0,
      },
    },
    Date.now()
  );
}

beforeEach(() => {
  crossDevicePlaybackStore.reset({ accountId: null, enabled: false });
  hoisted.setMPCurrentTime.mockClear();
  hoisted.setMPItemLabeledItemEnclosures.mockClear();
  hoisted.updateNowPlaying.mockClear();
  hoisted.reqAccountPlaybackSendCommand.mockClear();
  hoisted.abridgedRef.current = {
    items: {},
    clips: {},
    item_soundbites: {},
    add_by_rss_resource_datas: {},
  };
});

afterEach(() => {
  cleanup();
  crossDevicePlaybackStore.reset({ accountId: null, enabled: false });
});

describe('useMediaPlayerResourceUpdate near-end clamp (matrix § 6)', () => {
  it('item-podcast: p well below d-5 -> setMPCurrentTime(p)', () => {
    dispatch(
      {
        items: { 10: { p: '150', d: '3000' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(10) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(150);
  });

  it('item-podcast: p exactly at d-5 stays at that position', () => {
    dispatch(
      {
        items: { 10: { p: '2995', d: '3000' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(10) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(2995);
  });

  it('item-podcast: p just under d-5 -> not clamped', () => {
    dispatch(
      {
        items: { 10: { p: '2994', d: '3000' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(10) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(2994);
  });

  it('item-video: a position in the last few seconds is kept', () => {
    dispatch(
      {
        items: { 11: { p: '2999', d: '3000' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Video), item: item(11) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(2999);
  });

  it('clip: clamp applies against clip-row abridged p/d', () => {
    const it = item(10);
    dispatch(
      {
        items: {},
        clips: { 7: { p: '58', d: '60' } },
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: it, clip: clip(7, it) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(0);
  });

  it('soundbite: clamp applies against soundbite-row abridged p/d', () => {
    const it = item(10);
    dispatch(
      {
        items: {},
        clips: {},
        item_soundbites: { 8: { p: '14', d: '15' } },
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: it, itemSoundbite: soundbite(8, it) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(0);
  });

  it('item-music: always 0 regardless of abridged p (music skip path, not clamp)', () => {
    dispatch(
      {
        items: { 12: { p: '200', d: '240' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Music), item: item(12) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(0);
  });

  it('item-podcast: zero duration -> clamp gate is false, setMPCurrentTime(p)', () => {
    dispatch(
      {
        items: { 13: { p: '2995', d: '0' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(13) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(2995);
  });

  it('item-podcast: missing abridged row -> setMPCurrentTime(0)', () => {
    dispatch(
      {
        items: {},
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(99) }
    );
    expect(hoisted.setMPCurrentTime).toHaveBeenCalledWith(0);
  });

  it('keeps the item file list when playback starts on a different item', () => {
    const next = item(11);
    next.item_enclosures = [
      {
        id: 1,
        item_id: 11,
        type: 'audio/mpeg',
        item_enclosure_default: true,
        item_enclosure_integrity: null,
        item_enclosure_sources: [
          { id: 1, item_enclosure_id: 1, uri: 'http://localhost:2111/e2e/audio/a.mp3' },
        ],
      },
    ];
    const args: UpdateArgs = {
      target: playbackTargetFromStandardLoad({
        channel: channel(MediumEnum.Podcast),
        clip: null,
        item: next,
        itemChapter: null,
        itemSoundbite: null,
        musicIntent: 'explicit_play',
      }),
      itemChapterShouldSeek: false,
      enclosureSelectedParams: 'use-active-item-or-default',
      skipMoveNowPlayingToHistory: false,
      shouldPlay: true,
      isPlaying: true,
      newAutoQueueConfig: {
        playlist_id_text: null,
        disabled: false,
        random: false,
        repeat: false,
        nextPage: 1,
        shuffleHash: '',
      },
      autoQueueShouldClear: false,
    };
    render(<Probe args={args} />);
    expect(hoisted.setMPItemLabeledItemEnclosures).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          mediaType: 'audio',
          enclosure: expect.objectContaining({
            item_enclosure_sources: expect.arrayContaining([
              expect.objectContaining({ uri: 'http://localhost:2111/e2e/audio/a.mp3' }),
            ]),
          }),
        }),
      ])
    );
  });

  it('sends play_item and sets no player state while another device is playing', () => {
    setRoleRemote();
    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('remote');
    dispatch(
      {
        items: { 10: { p: '150', d: '3000' } },
        clips: {},
        item_soundbites: {},
        add_by_rss_resource_datas: {},
      },
      { channel: channel(MediumEnum.Podcast), item: item(10) }
    );

    expect(hoisted.reqAccountPlaybackSendCommand).toHaveBeenCalledWith({
      command: {
        type: 'play_item',
        resource: { kind: 'item', item_id_text: 'item-10' },
        add_by_rss_resource_data: null,
        start_seconds: null,
      },
    });
    expect(hoisted.setMPCurrentTime).not.toHaveBeenCalled();
    expect(hoisted.setMPItemLabeledItemEnclosures).not.toHaveBeenCalled();
    expect(hoisted.updateNowPlaying).not.toHaveBeenCalled();
    expect(crossDevicePlaybackStore.getSnapshot().displayState).toBe(
      crossDevicePlaybackStore.getSnapshot().state
    );
  });

  it('does not replay a previously active episode after another device takes over and leaves', async () => {
    crossDevicePlaybackStore.reset({ accountId: 1, enabled: true });
    crossDevicePlaybackStore.applyPresenceResponse(
      { session_id_text: 'session-this', devices: { revision: 1, devices: [] }, state: null },
      Date.now()
    );
    hoisted.abridgedRef.current = {
      items: { 10: { p: '0', d: '60' } },
      clips: {},
      item_soundbites: {},
      add_by_rss_resource_datas: {},
    };
    const loadInput: UpdateArgs = {
      target: playbackTargetFromStandardLoad({
        channel: channel(MediumEnum.Podcast),
        clip: null,
        item: item(10),
        itemChapter: null,
        itemSoundbite: null,
        musicIntent: 'explicit_play',
      }),
      itemChapterShouldSeek: false,
      enclosureSelectedParams: defaultEnclosureParams,
      skipMoveNowPlayingToHistory: false,
      newAutoQueueConfig: {
        playlist_id_text: null,
        disabled: false,
        random: false,
        repeat: false,
        nextPage: 1,
        shuffleHash: '',
      },
      autoQueueShouldClear: false,
    };
    function OneShotProbe() {
      const update = useMediaPlayerResourceUpdate();
      useEffect(() => {
        update(loadInput);
      }, []);
      return null;
    }
    render(<OneShotProbe />);
    expect(hoisted.updateNowPlaying).toHaveBeenCalledTimes(1);

    // This tab becomes active, then another device takes over, then that device leaves.
    act(() => {
      crossDevicePlaybackStore.beginClaim();
      crossDevicePlaybackStore.applyOwnPublish(
        {
          claim: true,
          resource: {
            ref: { kind: 'item', item_id_text: 'item-10' },
            medium: MediumEnum.Podcast,
            title: 'Item 10',
            channel_title: 'Channel',
            image_url: null,
          },
          status: 'playing',
          is_live: false,
          position_seconds: 0,
          duration_seconds: 60,
          rate: 1,
        },
        { revision: 1, active_session_id_text: 'session-this' }
      );
      crossDevicePlaybackStore.confirmClaim();
    });
    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('active');

    hoisted.updateNowPlaying.mockClear();
    act(() => {
      crossDevicePlaybackStore.releaseAudio();
      crossDevicePlaybackStore.applyStreamEvent(
        {
          type: ACCOUNT_PLAYBACK_STREAM_EVENT.state,
          data: {
            revision: 2,
            active_session_id_text: 'session-other',
            resource: {
              ref: { kind: 'item', item_id_text: 'item-20' },
              medium: MediumEnum.Podcast,
              title: 'Other item',
              channel_title: 'Other channel',
              image_url: null,
            },
            status: 'playing',
            is_live: false,
            position_seconds: 10,
            duration_seconds: 600,
            rate: 1,
            updated_at_ms: 0,
            sent_at_ms: 0,
          },
        },
        Date.now()
      );
    });
    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('remote');
    expect(hasDeferredExplicitPlay()).toBe(false);

    act(() => {
      crossDevicePlaybackStore.applyStreamEvent(
        {
          type: ACCOUNT_PLAYBACK_STREAM_EVENT.state,
          data: {
            revision: 3,
            active_session_id_text: null,
            resource: {
              ref: { kind: 'item', item_id_text: 'item-20' },
              medium: MediumEnum.Podcast,
              title: 'Other item',
              channel_title: 'Other channel',
              image_url: null,
            },
            status: 'paused',
            is_live: false,
            position_seconds: 30,
            duration_seconds: 600,
            rate: 1,
            updated_at_ms: 0,
            sent_at_ms: 0,
          },
        },
        Date.now()
      );
    });
    await Promise.resolve();

    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('idle');
    expect(hoisted.updateNowPlaying).not.toHaveBeenCalled();
  });
});
