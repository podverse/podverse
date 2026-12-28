import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DTOChannel, DTOItem, QueueResourcesAbridgedIndex } from '@podverse/helpers';
import {
  ACCOUNT_PLAYBACK_STREAM_EVENT,
  getQueueMediumIdFromMediumId,
  MediumEnum,
} from '@podverse/helpers';

import { crossDevicePlaybackStore } from '../../lib/crossDevicePlayback/crossDevicePlaybackStore';
import type { QueueResourceStoredKeys } from '../../lib/queue/queuePlaybackWrite';
import { useQueueResourcesUpdateNowPlaying } from '../useQueueResourceUpdateNowPlaying';
import { makeChannel, makeItem } from './hookDtoFixtures';

const emptyAbridgedIndex = (): QueueResourcesAbridgedIndex => ({
  add_by_rss_resource_datas: {},
  clips: {},
  item_soundbites: {},
  items: {},
});

type TestAccount = {
  id: number;
  account_membership_status: {
    account_membership_id: number;
    membership_expires_at: string;
  };
};

const memberAccount = (): TestAccount => ({
  id: 1,
  account_membership_status: {
    account_membership_id: 2,
    membership_expires_at: '2099-01-01T00:00:00.000Z',
  },
});

const lapsedAccount = (): TestAccount => ({
  id: 1,
  account_membership_status: {
    account_membership_id: 2,
    membership_expires_at: '2000-01-01T00:00:00.000Z',
  },
});

const hoisted = vi.hoisted(() => {
  const api = {
    reqQueueUpdateIsActiveQueue: vi.fn(),
    reqQueueResourceClipAddNowPlaying: vi.fn(() => Promise.resolve()),
    reqQueueResourceItemSoundbiteAddNowPlaying: vi.fn(() => Promise.resolve()),
    reqQueueResourceItemAddNowPlaying: vi.fn(() => Promise.resolve()),
  };

  const loggedInAccount: TestAccount = {
    id: 1,
    account_membership_status: {
      account_membership_id: 2,
      membership_expires_at: '2099-01-01T00:00:00.000Z',
    },
  };

  const state: {
    abridgedIndex: QueueResourcesAbridgedIndex;
    serverKnownKeys: QueueResourceStoredKeys;
  } = {
    abridgedIndex: {
      add_by_rss_resource_datas: {},
      clips: {},
      item_soundbites: {},
      items: {},
    },
    serverKnownKeys: {
      clips: new Set(),
      item_soundbites: new Set(),
      items: new Set(),
      add_by_rss_resource_datas: new Set(),
    },
  };

  return {
    api,
    state,
    loggedInAccount,
    setActiveQueue: vi.fn(),
    setQueueResourcesAbridgedIndex: vi.fn((next: QueueResourcesAbridgedIndex) => {
      state.abridgedIndex = next;
    }),
    setServerKnownQueueResourceKeys: vi.fn(
      (
        next:
          QueueResourceStoredKeys | ((current: QueueResourceStoredKeys) => QueueResourceStoredKeys)
      ) => {
        state.serverKnownKeys = typeof next === 'function' ? next(state.serverKnownKeys) : next;
      }
    ),
    updateAbridgedIndex: vi.fn(),
    writePlaybackHandoffLocalState: vi.fn(),
  };
});

vi.mock('../../factories/apiRequestService', () => ({
  getApiRequestService: () => hoisted.api,
}));

vi.mock('../../contexts/Config', () => ({
  useConfig: () => ({
    public: {
      cookieConsent: {
        bannerEnabled: false,
      },
    },
  }),
}));

vi.mock('../../contexts/LocalSettings', () => ({
  useLocalSettings: () => ({
    cookieConsent: null,
  }),
}));

vi.mock('../../contexts/Account', () => ({
  useAccount: () => ({
    loggedInAccount: hoisted.loggedInAccount,
  }),
}));

vi.mock('../../contexts/Queue', () => ({
  useQueues: () => ({
    queues: [
      {
        id: 1,
        id_text: 'queue-1',
        medium_id: getQueueMediumIdFromMediumId(MediumEnum.Podcast),
      },
    ],
    setActiveQueue: hoisted.setActiveQueue,
  }),
}));

vi.mock('../../contexts/QueueResourcesAbridgedIndex', () => ({
  useQueueResourcesAbridgedIndex: () => ({
    queueResourcesAbridgedIndex: hoisted.state.abridgedIndex,
    setQueueResourcesAbridgedIndex: hoisted.setQueueResourcesAbridgedIndex,
    serverKnownQueueResourceKeys: hoisted.state.serverKnownKeys,
    setServerKnownQueueResourceKeys: hoisted.setServerKnownQueueResourceKeys,
  }),
}));

vi.mock('../playbackHandoffState', async () => {
  const actual =
    await vi.importActual<typeof import('../playbackHandoffState')>('../playbackHandoffState');
  return {
    ...actual,
    writePlaybackHandoffLocalState: hoisted.writePlaybackHandoffLocalState,
  };
});

vi.mock('../useQueueResourcesAbridgedIndexUpdate', () => ({
  useQueueResourcesAbridgedIndexUpdate: () => hoisted.updateAbridgedIndex,
}));

const channel: DTOChannel = makeChannel();

const item: DTOItem = makeItem({
  id: 10,
  id_text: 'item-10',
  title: 'Test item',
  channel_id: 1,
});

function setServerKnownItem(): void {
  hoisted.state.serverKnownKeys = {
    clips: new Set(),
    item_soundbites: new Set(),
    items: new Set([item.id]),
    add_by_rss_resource_datas: new Set(),
  };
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

describe('useQueueResourcesUpdateNowPlaying', () => {
  afterEach(() => {
    crossDevicePlaybackStore.reset({ accountId: null, enabled: false });
  });

  beforeEach(() => {
    Object.assign(hoisted.loggedInAccount, memberAccount());
    hoisted.state.abridgedIndex = emptyAbridgedIndex();
    hoisted.state.serverKnownKeys = {
      clips: new Set(),
      item_soundbites: new Set(),
      items: new Set(),
      add_by_rss_resource_datas: new Set(),
    };
    hoisted.api.reqQueueUpdateIsActiveQueue.mockReset();
    hoisted.api.reqQueueResourceClipAddNowPlaying.mockReset();
    hoisted.api.reqQueueResourceClipAddNowPlaying.mockResolvedValue(undefined);
    hoisted.api.reqQueueResourceItemSoundbiteAddNowPlaying.mockReset();
    hoisted.api.reqQueueResourceItemSoundbiteAddNowPlaying.mockResolvedValue(undefined);
    hoisted.api.reqQueueResourceItemAddNowPlaying.mockReset();
    hoisted.api.reqQueueResourceItemAddNowPlaying.mockResolvedValue(undefined);
    hoisted.setActiveQueue.mockClear();
    hoisted.updateAbridgedIndex.mockClear();
    hoisted.setQueueResourcesAbridgedIndex.mockClear();
    hoisted.setServerKnownQueueResourceKeys.mockClear();
    hoisted.writePlaybackHandoffLocalState.mockClear();
  });

  it('skips progress_tick writes while paused', async () => {
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 32,
        eventKind: 'progress_tick',
        isPlaying: false,
      });
    });

    expect(hoisted.api.reqQueueUpdateIsActiveQueue).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).not.toHaveBeenCalled();
  });

  it('posts progress_tick while playing with event kind and timestamp', async () => {
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpDuration: 3600,
        mpCurrentTime: 120,
        eventKind: 'progress_tick',
        isPlaying: true,
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      'item-10',
      expect.objectContaining({
        playback_position: '120',
        media_file_duration: '3600',
        playback_event_kind: 'progress_tick',
        last_played_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
  });

  it('posts pause writes with pause event kind and timestamp', async () => {
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 98,
        eventKind: 'pause',
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      'item-10',
      expect.objectContaining({
        playback_position: '98',
        playback_event_kind: 'pause',
        last_played_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
  });

  it('writes nothing while another device is the active playback device', async () => {
    setRoleRemote();
    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('remote');
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 98,
        eventKind: 'pause',
      });
    });

    expect(hoisted.api.reqQueueUpdateIsActiveQueue).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.updateAbridgedIndex).not.toHaveBeenCalled();
    expect(hoisted.setQueueResourcesAbridgedIndex).not.toHaveBeenCalled();
  });

  it('does not post now-playing after membership ends when the item is not stored', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 12,
        eventKind: 'play',
      });
    });

    expect(hoisted.api.reqQueueUpdateIsActiveQueue).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceClipAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemSoundbiteAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.writePlaybackHandoffLocalState).not.toHaveBeenCalled();
    expect(hoisted.setQueueResourcesAbridgedIndex).toHaveBeenCalled();
  });

  it('posts now-playing for a stored item after membership ends and skips the handoff record', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    setServerKnownItem();
    hoisted.state.abridgedIndex.items[item.id] = { d: '30', p: '1', z: true };
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 12,
        eventKind: 'play',
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      'item-10',
      expect.objectContaining({ playback_event_kind: 'play' })
    );
    expect(hoisted.api.reqQueueUpdateIsActiveQueue).toHaveBeenCalledWith('queue-1', true);
    expect(hoisted.writePlaybackHandoffLocalState).not.toHaveBeenCalled();
    expect(hoisted.setQueueResourcesAbridgedIndex).not.toHaveBeenCalled();
  });

  it('keeps playing in the browser when a stored-row now-playing post is refused for membership', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    setServerKnownItem();
    hoisted.state.abridgedIndex.items[item.id] = { d: '30', p: '1' };
    hoisted.api.reqQueueResourceItemAddNowPlaying.mockRejectedValueOnce({
      response: {
        status: 403,
        data: {
          i18nKey: 'membership.membership_expired',
          message: 'Your membership has expired.',
        },
      },
    });
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 12,
        eventKind: 'play',
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).toHaveBeenCalled();
    expect(hoisted.setQueueResourcesAbridgedIndex).toHaveBeenCalled();
    expect(hoisted.writePlaybackHandoffLocalState).not.toHaveBeenCalled();
  });

  it('propagates a stored-row now-playing failure that is not a membership refusal', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    setServerKnownItem();
    hoisted.state.abridgedIndex.items[item.id] = { d: '30', p: '1' };
    hoisted.api.reqQueueResourceItemAddNowPlaying.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await expect(
        result.current({
          mpChannel: channel,
          mpClip: null,
          mpItem: item,
          mpItemSoundbite: null,
          mpCurrentTime: 12,
          eventKind: 'play',
        })
      ).rejects.toThrow('offline');
    });
    expect(hoisted.setQueueResourcesAbridgedIndex).not.toHaveBeenCalled();
  });

  it('keeps a lapsed account local-only after a local snapshot writes the item into the abridged index', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    const { result, rerender } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 12,
        eventKind: 'play',
      });
    });

    expect(Object.prototype.hasOwnProperty.call(hoisted.state.abridgedIndex.items, item.id)).toBe(
      true
    );
    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueUpdateIsActiveQueue).not.toHaveBeenCalled();

    rerender();

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 20,
        eventKind: 'progress_tick',
        isPlaying: true,
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueUpdateIsActiveQueue).not.toHaveBeenCalled();
    expect(hoisted.writePlaybackHandoffLocalState).not.toHaveBeenCalled();
    expect(hoisted.setQueueResourcesAbridgedIndex).toHaveBeenCalledTimes(2);
  });

  it('remembers a server-accepted now-playing row for a later lapsed play', async () => {
    const { result, rerender } = renderHook(() => useQueueResourcesUpdateNowPlaying());

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 12,
        eventKind: 'play',
      });
    });

    expect(hoisted.state.serverKnownKeys.items.has(item.id)).toBe(true);

    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    rerender();
    hoisted.api.reqQueueResourceItemAddNowPlaying.mockClear();
    hoisted.api.reqQueueUpdateIsActiveQueue.mockClear();

    await act(async () => {
      await result.current({
        mpChannel: channel,
        mpClip: null,
        mpItem: item,
        mpItemSoundbite: null,
        mpCurrentTime: 20,
        eventKind: 'pause',
      });
    });

    expect(hoisted.api.reqQueueResourceItemAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      'item-10',
      expect.objectContaining({ playback_event_kind: 'pause' })
    );
    expect(hoisted.api.reqQueueUpdateIsActiveQueue).toHaveBeenCalledWith('queue-1', true);
  });
});
