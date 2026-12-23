import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DTOChannel, DTOItem, DTOQueueResource } from '@podverse/helpers';
import { MediumEnum } from '@podverse/helpers';

import {
  makeChannel,
  makeItem,
  makeQueue,
  makeQueueResource as makeQueueResourceFixture,
} from '../../../../test/dtoFixtures';
import { ListQueueResources } from '../ListQueueResources';

type EpisodeRowProps = {
  item: DTOItem;
};

const hoisted = vi.hoisted(() => {
  const mediaPlayer: {
    mpAddByRSS: null;
    mpChannel: DTOChannel | null;
    mpClip: null;
    mpItem: DTOItem | null;
    mpItemSoundbite: null;
  } = {
    mpAddByRSS: null,
    mpChannel: null,
    mpClip: null,
    mpItem: null,
    mpItemSoundbite: null,
  };
  return {
    mediaPlayer,
    queueResourcesLoadActive: vi.fn(),
  };
});

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../../../../contexts/AutoQueue', () => ({
  useAutoQueue: () => ({ autoQueueConfig: { random: false, repeat: false } }),
}));

vi.mock('../../../../contexts/MediaPlayer', () => ({
  useMediaPlayer: () => hoisted.mediaPlayer,
}));

vi.mock('../../../../contexts/Modals', () => ({
  useModals: () => ({ setModalAuthLogin: vi.fn() }),
}));

vi.mock('../../../../contexts/Queue', () => ({
  useQueues: () => ({ activeQueue: makeQueue(), queues: [] }),
}));

vi.mock('../../../../factories/apiRequestService', () => ({
  getApiRequestService: () => ({}),
}));

vi.mock('../../../../hooks/useMediaPlayerResourceUpdate', () => ({
  useMediaPlayerResourceUpdate: () => vi.fn(),
}));

vi.mock('../../../../hooks/useMembershipGate', () => ({
  useMembershipGate: () => ({
    blockUnlessFeature: () => false,
    tryHandleMembershipGateError: () => false,
  }),
}));

vi.mock('../../../../hooks/usePlayAddByRSS', () => ({
  usePlayAddByRSS: () => vi.fn(),
}));

vi.mock('../../../../hooks/useQueueResourcesLoadActive', () => ({
  useQueueResourcesLoadActive: () => hoisted.queueResourcesLoadActive,
}));

vi.mock('../../Podcasts/Episodes/ListEpisodeRow', () => ({
  ListEpisodeRow: ({ item }: EpisodeRowProps) => (
    <div
      data-description={item.item_description?.preview ?? ''}
      data-testid="episode-row"
      data-title={item.title ?? ''}
    />
  ),
}));

vi.mock('../../Music/Albums/Tracks/ListTrackRow', () => ({
  ListTrackRow: ({ item }: EpisodeRowProps) => (
    <div data-testid="track-row" data-title={item.title ?? ''} />
  ),
}));

vi.mock('../../Clips/ListClipRow', () => ({
  ListClipRow: () => <div data-testid="clip-row" />,
}));

vi.mock('../../ItemSoundbites/ListItemSoundbiteRow', () => ({
  ListItemSoundbiteRow: () => <div data-testid="soundbite-row" />,
}));

vi.mock('../ListQueueResourceRow', () => ({
  ListQueueResourceRow: ({ queueResource }: { queueResource: DTOQueueResource }) => (
    <div data-testid={`queue-row-${queueResource.id}`} />
  ),
}));

const episodeItem = (overrides: Partial<DTOItem> = {}): DTOItem =>
  makeItem({
    id: 7,
    id_text: 'episode-7',
    title: 'Episode Seven',
    item_description: {
      id: 1,
      item_id: 7,
      preview: 'Tiny description',
      value: '<p>Tiny description</p>',
    },
    ...overrides,
  });

const podcastChannel = (): DTOChannel =>
  makeChannel({ id_text: 'podcast-1', medium_id: MediumEnum.Podcast, title: 'Podcast One' });

const makeQueueResource = (
  overrides: Parameters<typeof makeQueueResourceFixture>[0] = {}
): DTOQueueResource => {
  const row = makeQueueResourceFixture(overrides);
  if (row.item === null) {
    throw new Error('ListQueueResources test rows need an item');
  }
  return { ...row, item: row.item };
};

describe('ListQueueResources', () => {
  beforeEach(() => {
    hoisted.queueResourcesLoadActive.mockReset();
    hoisted.mediaPlayer.mpAddByRSS = null;
    hoisted.mediaPlayer.mpChannel = null;
    hoisted.mediaPlayer.mpClip = null;
    hoisted.mediaPlayer.mpItem = null;
    hoisted.mediaPlayer.mpItemSoundbite = null;
  });

  afterEach(() => {
    cleanup();
  });

  it('does not paint rows or the player-only Now Playing row while a medium loads', () => {
    hoisted.mediaPlayer.mpItem = episodeItem();
    hoisted.mediaPlayer.mpChannel = podcastChannel();
    const oldRow = makeQueueResource({
      id: 99,
      item: makeItem({ id: 99, id_text: 'old-item', title: 'Old Medium Row' }),
      list_position: '1',
    });

    render(
      <ListQueueResources
        isLoading
        queueMedium="av"
        queueResources={[oldRow]}
        showLoginMessage={false}
      />
    );

    expect(screen.queryByTestId('queue-row-99')).toBeNull();
    expect(screen.queryByTestId('episode-row')).toBeNull();
    expect(screen.queryByText('features.queue.empty_podcasts')).toBeNull();
  });

  it('paints the settled Now Playing and upcoming rows together after loading', () => {
    const nowPlaying = makeQueueResource({
      id: 1,
      item: makeItem({ id: 1, id_text: 'now-playing', title: 'Now Playing Episode' }),
      list_position: '0',
    });
    const upcoming = makeQueueResource({
      id: 2,
      item: makeItem({ id: 2, id_text: 'upcoming', title: 'Upcoming Episode' }),
      list_position: '1',
    });
    hoisted.mediaPlayer.mpItem = nowPlaying.item;
    hoisted.mediaPlayer.mpChannel = podcastChannel();

    const { rerender } = render(
      <ListQueueResources isLoading queueMedium="av" queueResources={[]} showLoginMessage={false} />
    );

    expect(screen.queryByTestId('queue-row-1')).toBeNull();

    rerender(
      <ListQueueResources
        isLoading={false}
        queueMedium="av"
        queueResources={[nowPlaying, upcoming]}
        showLoginMessage={false}
      />
    );

    expect(screen.getByTestId('queue-row-1')).toBeTruthy();
    expect(screen.getByTestId('queue-row-2')).toBeTruthy();
  });

  it('omits the episode description from the player-only Now Playing row', () => {
    hoisted.mediaPlayer.mpItem = episodeItem();
    hoisted.mediaPlayer.mpChannel = podcastChannel();

    render(
      <ListQueueResources
        isLoading={false}
        queueMedium="av"
        queueResources={[]}
        showLoginMessage={false}
      />
    );

    const row = screen.getByTestId('episode-row');
    expect(row.getAttribute('data-title')).toBe('Episode Seven');
    expect(row.getAttribute('data-description')).toBe('');
  });
});
