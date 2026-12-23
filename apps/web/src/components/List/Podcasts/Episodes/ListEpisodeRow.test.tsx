import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DTOItem } from '@podverse/helpers';
import { MediumEnum } from '@podverse/helpers';
import { ImageRuntimeProvider } from '@podverse/ui';

import { makeChannel, makeItem } from '../../../../test/dtoFixtures';
import { ListEpisodeRow } from './ListEpisodeRow';

const hoisted = vi.hoisted(() => {
  const mediaPlayerState: {
    mpIsPlaying: boolean;
    mpItem: DTOItem | null;
    setMPIsPlaying: ReturnType<typeof vi.fn>;
  } = {
    mpIsPlaying: false,
    mpItem: null,
    setMPIsPlaying: vi.fn(),
  };
  return {
    engageItem: vi.fn(),
    mediaPlayerResourceUpdate: vi.fn(),
    mediaPlayerState,
    setModalLoginRequired: vi.fn(),
    setModalPlaylistAddTo: vi.fn(),
    setModalShare: vi.fn(),
    setModalSourceSelector: vi.fn(),
  };
});

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () => (key: string) => key,
}));

vi.mock('next/image', () => ({
  default: function MockNextImage(props: { alt: string; src: string }) {
    return <img alt={props.alt} src={props.src} />;
  },
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    onClick,
  }: {
    children: ReactElement;
    href?: string;
    onClick?: () => void;
  }) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
}));

vi.mock('../../../../contexts/Account', () => ({
  useAccount: () => ({ loggedInAccount: null }),
}));

vi.mock('../../../../contexts/AutoQueue', () => ({
  useAutoQueue: () => ({
    autoQueueConfig: {
      nextPage: 1,
      playlist_id_text: null,
      random: false,
      repeat: false,
      shuffleHash: '',
    },
  }),
}));

vi.mock('../../../../contexts/MediaPlayer', () => ({
  useMediaPlayer: () => hoisted.mediaPlayerState,
}));

vi.mock('../../../../contexts/MediaPlayerCurrentTime', () => ({
  useMediaPlayerCurrentTime: () => ({ mpCurrentTime: 10 }),
}));

vi.mock('../../../../hooks/useRemoteRowPlayback', () => ({
  useRemoteRowPlayback: () => ({ isCurrent: false, isPlaying: false, showsProgress: false }),
}));

vi.mock('../../../../contexts/Modals', () => ({
  useModals: () => ({
    setModalLoginRequired: hoisted.setModalLoginRequired,
    setModalPlaylistAddTo: hoisted.setModalPlaylistAddTo,
    setModalShare: hoisted.setModalShare,
    setModalSourceSelector: hoisted.setModalSourceSelector,
  }),
}));

vi.mock('../../../../contexts/Queue', () => ({
  useQueues: () => ({ queues: [] }),
}));

vi.mock('../../../../contexts/QueueResourcesAbridgedIndex', () => ({
  useQueueResourcesAbridgedIndex: () => ({
    queueResourcesAbridgedIndex: {
      add_by_rss_resource_datas: {},
      clips: {},
      item_soundbites: {},
      items: {},
    },
  }),
}));

vi.mock('../../../../factories/apiRequestService', () => ({
  getApiRequestService: () => ({}),
}));

vi.mock('../../../../hooks/useChannelVisit', () => ({
  useChannelVisitActions: () => ({ engageItem: hoisted.engageItem }),
  useItemUnseenDot: () => false,
}));

vi.mock('../../../../hooks/useMarkQueueResourcePlayed', () => ({
  useMarkQueueResourcePlayed: () => vi.fn(),
}));

vi.mock('../../../../hooks/useMediaPlayerResourceUpdate', () => ({
  useMediaPlayerResourceUpdate: () => hoisted.mediaPlayerResourceUpdate,
}));

vi.mock('../../../../hooks/useQueueAddWithGate', () => ({
  useQueueAddWithGate: () => ({ runQueueAdd: vi.fn() }),
}));

const channel = makeChannel({
  id: 2,
  id_text: 'channel-2',
  medium_id: MediumEnum.Podcast,
  title: 'Test show',
});
const TITLE = 'Informational episode';
const item = makeItem({
  channel_id: 2,
  id: 5,
  id_text: 'episode-5',
  pub_date: '2026-01-02T00:00:00.000Z',
  title: TITLE,
});

const imageRuntime = {
  imageProxyEnabled: false,
  listGridSlotSize: 600,
  nextImageOptimizationEnabled: false,
  placeholderSrc: '/placeholder.png',
  proxyPathPrefix: '/api/proxy?url=',
} as const;

function renderWithRuntime(ui: ReactElement) {
  return render(<ImageRuntimeProvider {...imageRuntime}>{ui}</ImageRuntimeProvider>);
}

describe('ListEpisodeRow', () => {
  afterEach(() => {
    cleanup();
    hoisted.mediaPlayerState.mpIsPlaying = false;
    hoisted.mediaPlayerState.mpItem = null;
    hoisted.engageItem.mockClear();
    hoisted.mediaPlayerResourceUpdate.mockClear();
    hoisted.mediaPlayerState.setMPIsPlaying.mockClear();
  });

  it('renders the queue Now Playing row as static information', () => {
    hoisted.mediaPlayerState.mpItem = item;
    hoisted.mediaPlayerState.mpIsPlaying = true;

    renderWithRuntime(
      <ListEpisodeRow
        channel={channel}
        isEditModeQueue
        isNowPlayingQueueRow
        item={item}
        playlist_id_text={null}
      />
    );

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button', { name: 'pause' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'play' })).toBeNull();

    fireEvent.click(screen.getByText(TITLE));

    expect(hoisted.mediaPlayerResourceUpdate).not.toHaveBeenCalled();
    expect(hoisted.mediaPlayerState.setMPIsPlaying).not.toHaveBeenCalled();
    expect(hoisted.engageItem).not.toHaveBeenCalled();
  });

  it('keeps the normal episode row interactive', () => {
    hoisted.mediaPlayerState.mpIsPlaying = false;

    renderWithRuntime(<ListEpisodeRow channel={channel} item={item} playlist_id_text={null} />);

    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'play' })).toBeTruthy();
  });
});
