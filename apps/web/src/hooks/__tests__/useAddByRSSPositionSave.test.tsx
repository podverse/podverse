import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCOUNT_PLAYBACK_STREAM_EVENT,
  getQueueMediumIdFromMediumId,
  MediumEnum,
} from '@podverse/helpers';

import { crossDevicePlaybackStore } from '../../lib/crossDevicePlayback/crossDevicePlaybackStore';
import { useAddByRSSPositionSave } from '../useAddByRSSPositionSave';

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
    reqQueueResourceItemAddByRSSAddNowPlaying: vi.fn(
      (_queueIdText: string, _body: Record<string, unknown>) => Promise.resolve()
    ),
    reqQueueResourceItemAddByRSSAddHistory: vi.fn(
      (_queueIdText: string, _body: Record<string, unknown>) => Promise.resolve()
    ),
  };
  const resourceData: { medium_id: number; title: string } = {
    medium_id: 2,
    title: 'Example feed item',
  };
  const player = {
    mpDuration: 0,
    mpAddByRSS: {
      idText: 'feed-1',
      resourceData,
    },
  };

  const loggedInAccount: TestAccount = {
    id: 1,
    account_membership_status: {
      account_membership_id: 2,
      membership_expires_at: '2099-01-01T00:00:00.000Z',
    },
  };

  return {
    api,
    loggedInAccount,
    player,
  };
});

vi.mock('../../factories/apiRequestService', () => ({
  getApiRequestService: () => hoisted.api,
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
  }),
}));

vi.mock('../../contexts/MediaPlayer', () => ({
  useMediaPlayer: () => hoisted.player,
}));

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

describe('useAddByRSSPositionSave', () => {
  afterEach(() => {
    crossDevicePlaybackStore.reset({ accountId: null, enabled: false });
  });

  beforeEach(() => {
    Object.assign(hoisted.loggedInAccount, memberAccount());
    hoisted.player.mpDuration = 0;
    hoisted.player.mpAddByRSS.resourceData.medium_id = MediumEnum.Podcast;
    hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying.mockClear();
    hoisted.api.reqQueueResourceItemAddByRSSAddHistory.mockClear();
  });

  it('skips add-by-RSS progress ticks when playback is paused', async () => {
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(15, 'progress_tick', false);
      await Promise.resolve();
    });

    expect(hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying).not.toHaveBeenCalled();
  });

  it('stamps add-by-RSS now-playing writes with timestamp and event kind', async () => {
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(42, 'pause');
      await Promise.resolve();
    });

    expect(hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      expect.objectContaining({
        playback_position: '42',
        playback_event_kind: 'pause',
        last_played_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(
      hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying.mock.calls[0]?.[1]
    ).not.toHaveProperty('media_file_duration');
  });

  it('sends a measured player duration on now-playing and history writes', async () => {
    hoisted.player.mpDuration = 95;
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(42, 'pause');
      await result.current.handleEnded(10);
      await result.current.handleClose(10);
    });

    expect(hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying).toHaveBeenCalledWith(
      'queue-1',
      expect.objectContaining({
        media_file_duration: '95',
        playback_position: '42',
      })
    );
    expect(hoisted.api.reqQueueResourceItemAddByRSSAddHistory).toHaveBeenNthCalledWith(
      1,
      'queue-1',
      expect.objectContaining({
        media_file_duration: '95',
        playback_event_kind: 'complete',
      })
    );
    expect(hoisted.api.reqQueueResourceItemAddByRSSAddHistory).toHaveBeenNthCalledWith(
      2,
      'queue-1',
      expect.objectContaining({
        media_file_duration: '95',
        playback_event_kind: 'skip',
      })
    );
  });

  it('omits a non-finite player duration', async () => {
    hoisted.player.mpDuration = Number.POSITIVE_INFINITY;
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(42, 'pause');
      await Promise.resolve();
    });

    expect(
      hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying.mock.calls[0]?.[1]
    ).not.toHaveProperty('media_file_duration');
  });

  it('saves no position and adds no history while another device is the active playback device', async () => {
    setRoleRemote();
    expect(crossDevicePlaybackStore.getSnapshot().role).toBe('remote');
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(42, 'pause');
      await result.current.handleEnded(600);
    });

    expect(hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemAddByRSSAddHistory).not.toHaveBeenCalled();
  });

  it('does not add history or insert now-playing after membership ends when the item is not stored', async () => {
    Object.assign(hoisted.loggedInAccount, lapsedAccount());
    const { result } = renderHook(() => useAddByRSSPositionSave());

    await act(async () => {
      result.current.savePosition(42, 'pause');
      await result.current.handleEnded(10);
      await result.current.handleClose(10);
    });

    expect(hoisted.api.reqQueueResourceItemAddByRSSAddNowPlaying).not.toHaveBeenCalled();
    expect(hoisted.api.reqQueueResourceItemAddByRSSAddHistory).not.toHaveBeenCalled();
  });
});
