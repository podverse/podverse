import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChannelUnseenBadge, DTOChannel } from '@podverse/helpers';

import { makeChannel } from '../../test/dtoFixtures';
import type { AlbumListItem } from '../Common/Artist/Album/types';
import type { ArtistListItem } from '../Common/Artist/types';
import type { PodcastListItem } from '../Common/Podcast/types';
import { CoreAlbums } from './Artist/Album/CoreAlbums';
import { CoreArtists } from './Artist/CoreArtists';
import { CorePodcasts } from './Podcast/CorePodcasts';

type RecordedProps = {
  channels?: unknown;
  items?: unknown;
  viewSelected?: unknown;
  unseenBadges?: unknown;
};

type RecordedSlots = {
  coreArtist: RecordedProps | null;
  commonArtist: RecordedProps | null;
  coreAlbum: RecordedProps | null;
  commonAlbum: RecordedProps | null;
  corePodcast: RecordedProps | null;
  commonPodcast: RecordedProps | null;
};

const mocks = vi.hoisted(() => {
  const recorded: RecordedSlots = {
    coreArtist: null,
    commonArtist: null,
    coreAlbum: null,
    commonAlbum: null,
    corePodcast: null,
    commonPodcast: null,
  };

  return {
    setModalAuthLogin: vi.fn(),
    scrollMainToTop: vi.fn(),
    checkBackNavFlag: vi.fn(() => false),
    recorded,
  };
});

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../../contexts/Modals', () => ({
  useModals: () => ({ setModalAuthLogin: mocks.setModalAuthLogin }),
}));

vi.mock('../../utils/scroll', () => ({
  scrollMainToTop: mocks.scrollMainToTop,
}));

vi.mock('../../contexts/Navigation', () => ({
  checkBackNavFlag: mocks.checkBackNavFlag,
}));

vi.mock('./Artist/CoreArtistNodes', () => ({
  CoreArtistNodes: (props: RecordedProps) => {
    mocks.recorded.coreArtist = props;
    return <div data-testid="core-artist-nodes" />;
  },
}));

vi.mock('../Common/Artist/CommonArtistNodes', () => ({
  CommonArtistListNodes: (props: RecordedProps) => {
    mocks.recorded.commonArtist = props;
    return <div data-testid="common-artist-nodes" />;
  },
}));

vi.mock('./Artist/Album/CoreAlbumNodes', () => ({
  CoreAlbumNodes: (props: RecordedProps) => {
    mocks.recorded.coreAlbum = props;
    return <div data-testid="core-album-nodes" />;
  },
}));

vi.mock('../Common/Artist/Album/CommonAlbumNodes', () => ({
  CommonAlbumListNodes: (props: RecordedProps) => {
    mocks.recorded.commonAlbum = props;
    return <div data-testid="common-album-nodes" />;
  },
}));

vi.mock('./Podcast/CorePodcastNodes', () => ({
  CorePodcastNodes: (props: RecordedProps) => {
    mocks.recorded.corePodcast = props;
    return <div data-testid="core-podcast-nodes" />;
  },
}));

vi.mock('../Common/Podcast/CommonPodcastNodes', () => ({
  CommonPodcastListNodes: (props: RecordedProps) => {
    mocks.recorded.commonPodcast = props;
    return <div data-testid="common-podcast-nodes" />;
  },
}));

const setPage = vi.fn<(page: number) => void>();

function channelsWithId(id: number): DTOChannel[] {
  return [makeChannel({ id })];
}

type PageRenderProps<TItem> = {
  channels: DTOChannel[];
  showSubscribeMessage: boolean;
  items?: TItem[];
  unseenBadges?: ReadonlyMap<string, ChannelUnseenBadge>;
};

type PageCase<TItem> = {
  coreTestId: string;
  commonTestId: string;
  coreSlot: keyof RecordedSlots;
  commonSlot: keyof RecordedSlots;
  passesUnseenBadges: boolean;
  listItems: () => TItem[];
  element: (props: PageRenderProps<TItem>) => ReactElement;
};

function clearRecorded() {
  const slots: (keyof RecordedSlots)[] = [
    'coreArtist',
    'commonArtist',
    'coreAlbum',
    'commonAlbum',
    'corePodcast',
    'commonPodcast',
  ];
  for (const slot of slots) {
    mocks.recorded[slot] = null;
  }
}

function lockChannelPage<TItem>(page: PageCase<TItem>) {
  it('shows the login message and opens the login modal', () => {
    render(
      page.element({
        channels: channelsWithId(1),
        showSubscribeMessage: true,
      })
    );

    expect(screen.getByText('login_required')).toBeTruthy();
    expect(screen.queryByTestId(page.coreTestId)).toBeNull();
    expect(screen.queryByTestId(page.commonTestId)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'login' }));
    expect(mocks.setModalAuthLogin).toHaveBeenCalledWith({ isOpen: true });
  });

  it('renders core nodes when items are omitted', () => {
    const channels = channelsWithId(1);
    const unseenBadges = page.passesUnseenBadges
      ? new Map<string, ChannelUnseenBadge>([['channel', { count: 2, isCapped: false }]])
      : undefined;

    render(
      page.element({
        channels,
        showSubscribeMessage: false,
        ...(unseenBadges === undefined ? {} : { unseenBadges }),
      })
    );

    expect(screen.getByTestId(page.coreTestId)).toBeTruthy();
    expect(screen.queryByTestId(page.commonTestId)).toBeNull();

    const expected: RecordedProps = {
      channels,
      viewSelected: 'rows',
    };
    if (unseenBadges !== undefined) {
      expected.unseenBadges = unseenBadges;
    }
    expect(mocks.recorded[page.coreSlot]).toEqual(expected);
  });

  it('renders common nodes when items are set', () => {
    const items = page.listItems();

    render(
      page.element({
        channels: channelsWithId(1),
        items,
        showSubscribeMessage: false,
      })
    );

    expect(screen.queryByTestId(page.coreTestId)).toBeNull();
    expect(screen.getByTestId(page.commonTestId)).toBeTruthy();
    expect(mocks.recorded[page.commonSlot]).toEqual({
      items,
      viewSelected: 'rows',
    });
  });

  it('does not scroll on the first render, then scrolls once when channels change', () => {
    const view = render(
      page.element({
        channels: channelsWithId(1),
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).not.toHaveBeenCalled();

    view.rerender(
      page.element({
        channels: channelsWithId(2),
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).toHaveBeenCalledTimes(1);
  });

  it('keeps scroll on items while channels change, then scrolls once for a new items array', () => {
    const items = page.listItems();
    const view = render(
      page.element({
        channels: channelsWithId(1),
        items,
        showSubscribeMessage: false,
      })
    );

    view.rerender(
      page.element({
        channels: channelsWithId(2),
        items,
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).not.toHaveBeenCalled();

    view.rerender(
      page.element({
        channels: channelsWithId(2),
        items: page.listItems(),
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).toHaveBeenCalledTimes(1);
  });

  it('skips one channels change after back navigation, then scrolls once', () => {
    mocks.checkBackNavFlag.mockReturnValueOnce(true);

    const view = render(
      page.element({
        channels: channelsWithId(1),
        showSubscribeMessage: false,
      })
    );
    view.rerender(
      page.element({
        channels: channelsWithId(2),
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).not.toHaveBeenCalled();

    view.rerender(
      page.element({
        channels: channelsWithId(1),
        showSubscribeMessage: false,
      })
    );
    expect(mocks.scrollMainToTop).toHaveBeenCalledTimes(1);
  });
}

function renderArtists({ channels, items, showSubscribeMessage }: PageRenderProps<ArtistListItem>) {
  return (
    <CoreArtists
      channels={channels}
      page={1}
      setPage={setPage}
      showSubscribeMessage={showSubscribeMessage}
      totalPages={1}
      type="global"
      viewSelected="rows"
      {...(items === undefined ? {} : { items })}
    />
  );
}

function renderAlbums({ channels, items, showSubscribeMessage }: PageRenderProps<AlbumListItem>) {
  return (
    <CoreAlbums
      channels={channels}
      page={1}
      setPage={setPage}
      showSubscribeMessage={showSubscribeMessage}
      totalPages={1}
      type="global"
      viewSelected="rows"
      {...(items === undefined ? {} : { items })}
    />
  );
}

function renderPodcasts({
  channels,
  items,
  showSubscribeMessage,
  unseenBadges,
}: PageRenderProps<PodcastListItem>) {
  return (
    <CorePodcasts
      category={null}
      channels={channels}
      page={1}
      setPage={setPage}
      showSubscribeMessage={showSubscribeMessage}
      totalPages={1}
      type="global"
      viewSelected="rows"
      {...(items === undefined ? {} : { items })}
      {...(unseenBadges === undefined ? {} : { unseenBadges })}
    />
  );
}

beforeEach(() => {
  mocks.setModalAuthLogin.mockClear();
  mocks.scrollMainToTop.mockClear();
  mocks.checkBackNavFlag.mockReset();
  mocks.checkBackNavFlag.mockImplementation(() => false);
  clearRecorded();
});

afterEach(() => {
  cleanup();
});

describe('CoreArtists', () => {
  lockChannelPage({
    coreTestId: 'core-artist-nodes',
    commonTestId: 'common-artist-nodes',
    coreSlot: 'coreArtist',
    commonSlot: 'commonArtist',
    passesUnseenBadges: false,
    listItems: () => [{ id: 'a', title: 'A', href: '/a' }],
    element: renderArtists,
  });
});

describe('CoreAlbums', () => {
  lockChannelPage({
    coreTestId: 'core-album-nodes',
    commonTestId: 'common-album-nodes',
    coreSlot: 'coreAlbum',
    commonSlot: 'commonAlbum',
    passesUnseenBadges: false,
    listItems: () => [{ id: 'a', title: 'A', href: '/a' }],
    element: renderAlbums,
  });
});

describe('CorePodcasts', () => {
  lockChannelPage({
    coreTestId: 'core-podcast-nodes',
    commonTestId: 'common-podcast-nodes',
    coreSlot: 'corePodcast',
    commonSlot: 'commonPodcast',
    passesUnseenBadges: true,
    listItems: () => [{ id: 'a', title: 'A', href: '/a' }],
    element: renderPodcasts,
  });
});
