import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DTOChannel } from '@podverse/helpers';
import { buildDTOChannelImageLoadCandidates } from '@podverse/helpers';

import { IMAGES } from '../../constants/images';
import { ROUTES } from '../../constants/routes';
import { makeChannel } from '../../test/dtoFixtures';
import { CoreAlbumGridNode } from './Artist/Album/CoreAlbumGridNode';
import { CoreAlbumRow } from './Artist/Album/CoreAlbumRow';
import { CoreArtistGridNode } from './Artist/CoreArtistGridNode';
import { CoreArtistRow } from './Artist/CoreArtistRow';
import {
  toCoreAlbumListItem,
  toCoreArtistListItem,
  toCorePodcastListItem,
} from './coreChannelListItem';
import { CorePodcastGridNode } from './Podcast/CorePodcastGridNode';
import { CorePodcastRow } from './Podcast/CorePodcastRow';

const received = vi.hoisted(() => {
  type CoreListItem = {
    id: string;
    title: string;
    href: string;
    imageCandidates?: string[];
    lastPubDate?: string | null;
    subtitle?: string | null;
    showSubtitle?: boolean;
  };

  const slot = (): { current: CoreListItem | null } => ({ current: null });
  const podcastRow = slot();
  const podcastGrid = slot();
  const artistRow = slot();
  const artistGrid = slot();
  const albumRow = slot();
  const albumGrid = slot();

  const record =
    (target: { current: CoreListItem | null }) =>
    ({ item }: { item: CoreListItem }) => {
      target.current = item;
      return null;
    };

  return {
    podcastRow,
    podcastGrid,
    artistRow,
    artistGrid,
    albumRow,
    albumGrid,
    record,
  };
});

vi.mock('../Common/Podcast/CommonPodcastRow', () => ({
  CommonPodcastListRow: received.record(received.podcastRow),
}));

vi.mock('../Common/Podcast/CommonPodcastGridNode', () => ({
  CommonPodcastListGridNode: received.record(received.podcastGrid),
}));

vi.mock('../Common/Artist/CommonArtistRow', () => ({
  CommonArtistListRow: received.record(received.artistRow),
}));

vi.mock('../Common/Artist/CommonArtistGridNode', () => ({
  CommonArtistListGridNode: received.record(received.artistGrid),
}));

vi.mock('../Common/Artist/Album/CommonAlbumRow', () => ({
  CommonAlbumListRow: received.record(received.albumRow),
}));

vi.mock('../Common/Artist/Album/CommonAlbumGridNode', () => ({
  CommonAlbumListGridNode: received.record(received.albumGrid),
}));

const LAST_PUB_DATE = '2026-01-02T00:00:00.000Z';

const namedChannel = makeChannel({
  id: 7,
  id_text: 'ch7',
  title: 'Named',
  channel_images: [],
  channel_about: {
    id: 1,
    channel_id: 7,
    author: 'Ada',
    episode_count: null,
    explicit: null,
    itunes_type: null,
    language: null,
    last_pub_date: LAST_PUB_DATE,
    website_link_url: null,
  },
});

function channelWithNoAbout(channel: DTOChannel): DTOChannel {
  const { channel_about: _channelAbout, ...rest } = channel;
  return { ...rest, title: null };
}

function listImageCandidates(channel: DTOChannel): string[] {
  return buildDTOChannelImageLoadCandidates(
    channel.channel_images,
    IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET,
    'lesser'
  );
}

afterEach(() => {
  cleanup();
  received.podcastRow.current = null;
  received.podcastGrid.current = null;
  received.artistRow.current = null;
  received.artistGrid.current = null;
  received.albumRow.current = null;
  received.albumGrid.current = null;
});

describe('toCorePodcastListItem', () => {
  it('maps a named channel and leaves unseenBadge off the item', () => {
    const item = toCorePodcastListItem(namedChannel);

    expect(item).toEqual({
      id: '7',
      title: 'Named',
      imageCandidates: listImageCandidates(namedChannel),
      href: `${ROUTES.PODCAST}/ch7`,
      lastPubDate: LAST_PUB_DATE,
    });
    expect(item).not.toHaveProperty('unseenBadge');
  });

  it('uses an empty title and a null last pub date when about is omitted', () => {
    const channel = channelWithNoAbout(namedChannel);

    expect(toCorePodcastListItem(channel)).toEqual({
      id: '7',
      title: '',
      imageCandidates: listImageCandidates(channel),
      href: `${ROUTES.PODCAST}/ch7`,
      lastPubDate: null,
    });
  });
});

describe('toCoreArtistListItem', () => {
  it('maps a named channel and shows the subtitle when a last pub date exists', () => {
    const item = toCoreArtistListItem(namedChannel);

    expect(item).toEqual({
      id: '7',
      title: 'Named',
      imageCandidates: listImageCandidates(namedChannel),
      href: `${ROUTES.ARTIST}/ch7`,
      lastPubDate: LAST_PUB_DATE,
      showSubtitle: true,
    });
  });

  it('uses an empty title, a null last pub date, and hides the subtitle when about is omitted', () => {
    const channel = channelWithNoAbout(namedChannel);

    expect(toCoreArtistListItem(channel)).toEqual({
      id: '7',
      title: '',
      imageCandidates: listImageCandidates(channel),
      href: `${ROUTES.ARTIST}/ch7`,
      lastPubDate: null,
      showSubtitle: false,
    });
  });
});

describe('toCoreAlbumListItem', () => {
  it('maps a named channel with the author as subtitle', () => {
    const item = toCoreAlbumListItem(namedChannel);

    expect(item).toEqual({
      id: '7',
      title: 'Named',
      imageCandidates: listImageCandidates(namedChannel),
      href: `${ROUTES.ALBUM}/ch7`,
      subtitle: 'Ada',
    });
    expect(item).not.toHaveProperty('lastPubDate');
    expect(item).not.toHaveProperty('showSubtitle');
    expect(item).not.toHaveProperty('showAddByRssMarker');
  });

  it('uses an empty title and a null subtitle when about is omitted', () => {
    const channel = channelWithNoAbout(namedChannel);

    expect(toCoreAlbumListItem(channel)).toEqual({
      id: '7',
      title: '',
      imageCandidates: listImageCandidates(channel),
      href: `${ROUTES.ALBUM}/ch7`,
      subtitle: null,
    });
  });
});

describe('core channel row and grid components', () => {
  it('passes the same podcast item from the row and the grid', () => {
    const item = toCorePodcastListItem(namedChannel);

    render(<CorePodcastRow channel={namedChannel} />);
    render(<CorePodcastGridNode channel={namedChannel} />);

    expect(received.podcastRow.current).toEqual(item);
    expect(received.podcastGrid.current).toEqual(item);
  });

  it('passes the same artist item from the row and the grid', () => {
    const item = toCoreArtistListItem(namedChannel);

    render(<CoreArtistRow channel={namedChannel} />);
    render(<CoreArtistGridNode channel={namedChannel} />);

    expect(received.artistRow.current).toEqual(item);
    expect(received.artistGrid.current).toEqual(item);
  });

  it('passes the same album item from the row and the grid', () => {
    const item = toCoreAlbumListItem(namedChannel);

    render(<CoreAlbumRow channel={namedChannel} />);
    render(<CoreAlbumGridNode channel={namedChannel} />);

    expect(received.albumRow.current).toEqual(item);
    expect(received.albumGrid.current).toEqual(item);
  });
});
