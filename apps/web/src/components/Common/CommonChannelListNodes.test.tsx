import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CommonAlbumListNodes } from './Artist/Album/CommonAlbumNodes';
import type { AlbumListItem } from './Artist/Album/types';
import { CommonArtistListNodes } from './Artist/CommonArtistNodes';
import type { ArtistListItem } from './Artist/types';
import { CommonPodcastListNodes } from './Podcast/CommonPodcastNodes';
import type { PodcastListItem } from './Podcast/types';

type ItemIdProps = { item: { id: string } };

vi.mock('./Podcast/CommonPodcastRow', () => ({
  CommonPodcastListRow: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

vi.mock('./Podcast/CommonPodcastGridNode', () => ({
  CommonPodcastListGridNode: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

vi.mock('./Artist/CommonArtistRow', () => ({
  CommonArtistListRow: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

vi.mock('./Artist/CommonArtistGridNode', () => ({
  CommonArtistListGridNode: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

vi.mock('./Artist/Album/CommonAlbumRow', () => ({
  CommonAlbumListRow: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

vi.mock('./Artist/Album/CommonAlbumGridNode', () => ({
  CommonAlbumListGridNode: ({ item }: ItemIdProps) => <span>{item.id}</span>,
}));

const podcastItems = [{ id: '1' }, { id: '2' }, { id: '3' }] as unknown as PodcastListItem[];
const artistItems = [{ id: '1' }, { id: '2' }, { id: '3' }] as unknown as ArtistListItem[];
const albumItems = [{ id: '1' }, { id: '2' }, { id: '3' }] as unknown as AlbumListItem[];

afterEach(() => {
  cleanup();
});

function describeChannelList<T extends { id: string }>(
  name: string,
  renderNodes: (items: T[], viewSelected: 'rows' | 'grid') => ReturnType<typeof render>,
  items: T[]
): void {
  describe(name, () => {
    it('shows both ids, a separator above the first row, and one between the rows', () => {
      const { container } = renderNodes(items.slice(0, 2), 'rows');

      expect(screen.getByText('1')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy();
      expect(container.querySelectorAll('hr')).toHaveLength(2);
    });

    it('draws a leading separator and separators between rows, and does not follow the last item', () => {
      const { container } = renderNodes(items, 'rows');
      const list = container.firstElementChild;

      expect(screen.getByText('1')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy();
      expect(screen.getByText('3')).toBeTruthy();
      expect(container.querySelectorAll('hr')).toHaveLength(3);
      if (!(list instanceof HTMLElement)) {
        throw new Error('Expected a list element');
      }
      expect(list.firstElementChild?.tagName).toBe('HR');
      expect(list.lastElementChild?.textContent).toBe('3');
    });

    it('shows both ids and no separator when grid has two items', () => {
      const { container } = renderNodes(items.slice(0, 2), 'grid');

      expect(screen.getByText('1')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy();
      expect(container.querySelectorAll('hr')).toHaveLength(0);
    });
  });
}

describeChannelList(
  'CommonPodcastListNodes',
  (items, viewSelected) =>
    render(<CommonPodcastListNodes items={items} viewSelected={viewSelected} />),
  podcastItems
);

describeChannelList(
  'CommonArtistListNodes',
  (items, viewSelected) =>
    render(<CommonArtistListNodes items={items} viewSelected={viewSelected} />),
  artistItems
);

describeChannelList(
  'CommonAlbumListNodes',
  (items, viewSelected) =>
    render(<CommonAlbumListNodes items={items} viewSelected={viewSelected} />),
  albumItems
);
