import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeAddByRSSItemIndexItem, makeChannel, makeItem } from '../../test/dtoFixtures';
import type { SubscribedItemEntry } from '../../utils/subscribed/mergeSubscribedItems';
import { SubscribedEpisodeNodes } from './SubscribedEpisodeNodes';
import { SubscribedTrackNodes } from './SubscribedTrackNodes';

import styles from '../../styles/components/Common/List/ListNodes.module.scss';

const EPISODE_SERVER_ROW = 'episode-server-row';
const EPISODE_ADD_BY_RSS_ROW = 'episode-add-by-rss-row';
const EPISODE_SERVER_GRID = 'episode-server-grid';
const EPISODE_ADD_BY_RSS_GRID = 'episode-add-by-rss-grid';
const TRACK_SERVER_ROW = 'track-server-row';
const TRACK_ADD_BY_RSS_ROW = 'track-add-by-rss-row';
const TRACK_SERVER_GRID = 'track-server-grid';
const TRACK_ADD_BY_RSS_GRID = 'track-add-by-rss-grid';

const hoisted = vi.hoisted(() => ({
  episodeServerRow: vi.fn(),
  episodeAddByRssRow: vi.fn(),
  episodeServerGrid: vi.fn(),
  episodeAddByRssGrid: vi.fn(),
  trackServerRow: vi.fn(),
  trackAddByRssRow: vi.fn(),
  trackServerGrid: vi.fn(),
  trackAddByRssGrid: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../Common/Podcast/Episode/CommonEpisodeNodes', () => ({
  CommonEpisodeListItemRow: (props: Record<string, unknown>) => {
    hoisted.episodeServerRow(props);
    return <div data-testid={EPISODE_SERVER_ROW} />;
  },
}));

vi.mock('../Common/Artist/Album/Track/CommonTrackNodes', () => ({
  CommonTrackListItemRow: (props: Record<string, unknown>) => {
    hoisted.trackServerRow(props);
    return <div data-testid={TRACK_SERVER_ROW} />;
  },
}));

vi.mock('../Common/Podcast/Episode/CommonEpisodeGridNode', () => ({
  CommonEpisodeListGridNode: (props: Record<string, unknown>) => {
    hoisted.episodeServerGrid(props);
    return <div data-testid={EPISODE_SERVER_GRID} />;
  },
}));

vi.mock('../Common/Artist/Album/Track/CommonTrackGridNode', () => ({
  CommonTrackListGridNode: (props: Record<string, unknown>) => {
    hoisted.trackServerGrid(props);
    return <div data-testid={TRACK_SERVER_GRID} />;
  },
}));

vi.mock('../AddByRSS/Podcast/Episode/AddByRSSEpisodeRow', () => ({
  AddByRSSEpisodeRow: (props: Record<string, unknown>) => {
    hoisted.episodeAddByRssRow(props);
    return <div data-testid={EPISODE_ADD_BY_RSS_ROW} />;
  },
}));

vi.mock('../AddByRSS/Artist/Album/Track/AddByRSSTrackRow', () => ({
  AddByRSSTrackRow: (props: Record<string, unknown>) => {
    hoisted.trackAddByRssRow(props);
    return <div data-testid={TRACK_ADD_BY_RSS_ROW} />;
  },
}));

vi.mock('../AddByRSS/Podcast/Episode/AddByRSSEpisodeGridCard', () => ({
  AddByRSSEpisodeGridCard: (props: Record<string, unknown>) => {
    hoisted.episodeAddByRssGrid(props);
    return <div data-testid={EPISODE_ADD_BY_RSS_GRID} />;
  },
}));

vi.mock('../AddByRSS/Artist/Album/Track/AddByRSSTrackGridCard', () => ({
  AddByRSSTrackGridCard: (props: Record<string, unknown>) => {
    hoisted.trackAddByRssGrid(props);
    return <div data-testid={TRACK_ADD_BY_RSS_GRID} />;
  },
}));

function serverEntry(id: number, channel: { id: string } | null) {
  const dtoChannel = channel === null ? null : makeChannel({ id_text: channel.id });
  const item = makeItem({
    id,
    channel: dtoChannel ?? undefined,
  });
  const entry: SubscribedItemEntry = { source: 'server', item };
  return { entry, item, channel: dtoChannel };
}

function addByRssEntry(fields: {
  id: string;
  idText: string;
  channelIdText: string;
  channelTitle: string;
  channelImageUrl: string;
  bundle: { id: string };
}) {
  const item = makeAddByRSSItemIndexItem({
    id: fields.id,
    idText: fields.idText,
    channelIdText: fields.channelIdText,
    channelTitle: fields.channelTitle,
    channelImageUrl: fields.channelImageUrl,
  });
  const entry: SubscribedItemEntry = { source: 'add-by-rss', item };
  return { entry, item };
}

function mixedEntries() {
  const server = serverEntry(9, { id: 'server-channel' });
  const channel = server.channel;
  const rssA = addByRssEntry({
    id: 'a',
    idText: 'a-text',
    channelIdText: 'feed-1',
    channelTitle: 'Feed One',
    channelImageUrl: 'https://example.com/a.png',
    bundle: { id: 'bundle-a' },
  });
  const rssB = addByRssEntry({
    id: 'b',
    idText: 'b-text',
    channelIdText: 'feed-2',
    channelTitle: 'Feed Two',
    channelImageUrl: 'https://example.com/b.png',
    bundle: { id: 'bundle-b' },
  });
  return {
    channel,
    server,
    rssA,
    rssB,
    entries: [rssA.entry, server.entry, rssB.entry],
  };
}

const surfaces = [
  {
    label: 'SubscribedEpisodeNodes',
    Nodes: SubscribedEpisodeNodes,
    rowsClass: styles.list,
    serverRow: hoisted.episodeServerRow,
    addByRssRow: hoisted.episodeAddByRssRow,
    serverGrid: hoisted.episodeServerGrid,
    addByRssGrid: hoisted.episodeAddByRssGrid,
    serverRowTestId: EPISODE_SERVER_ROW,
    addByRssRowTestId: EPISODE_ADD_BY_RSS_ROW,
  },
  {
    label: 'SubscribedTrackNodes',
    Nodes: SubscribedTrackNodes,
    rowsClass: styles.listTracks,
    serverRow: hoisted.trackServerRow,
    addByRssRow: hoisted.trackAddByRssRow,
    serverGrid: hoisted.trackServerGrid,
    addByRssGrid: hoisted.trackAddByRssGrid,
    serverRowTestId: TRACK_SERVER_ROW,
    addByRssRowTestId: TRACK_ADD_BY_RSS_ROW,
  },
];

afterEach(() => {
  cleanup();
});

describe.each(surfaces)('$label', (surface) => {
  beforeEach(() => {
    surface.serverRow.mockClear();
    surface.addByRssRow.mockClear();
    surface.serverGrid.mockClear();
    surface.addByRssGrid.mockClear();
  });

  it('renders one visible server row and no separator', () => {
    const server = serverEntry(1, { id: 'channel-1' });
    const { container } = render(<surface.Nodes entries={[server.entry]} viewSelected="rows" />);

    const root = container.firstElementChild;
    const rowsClass = surface.rowsClass ?? '';
    const children = root === null ? [] : Array.from(root.children);
    expect(root?.classList.contains(rowsClass)).toBe(true);
    expect(children).toHaveLength(1);
    expect(children[0]?.getAttribute('data-testid')).toBe(surface.serverRowTestId);
    expect(screen.queryByTestId(surface.addByRssRowTestId)).toBeNull();
    expect(surface.serverRow).toHaveBeenCalledTimes(1);
    expect(surface.addByRssRow).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
  });

  it('places a separator between two visible rows and none after the last row', () => {
    const server = serverEntry(1, { id: 'channel-1' });
    const rss = addByRssEntry({
      id: 'only',
      idText: 'only-text',
      channelIdText: 'feed-only',
      channelTitle: 'Only Feed',
      channelImageUrl: 'https://example.com/only.png',
      bundle: { id: 'bundle-only' },
    });
    const { container } = render(
      <surface.Nodes entries={[server.entry, rss.entry]} viewSelected="rows" />
    );

    const root = container.firstElementChild;
    const children = root === null ? [] : Array.from(root.children);
    expect(children).toHaveLength(3);
    expect(children[0]?.getAttribute('data-testid')).toBe(surface.serverRowTestId);
    expect(children[1]?.tagName).toBe('HR');
    expect(children[2]?.getAttribute('data-testid')).toBe(surface.addByRssRowTestId);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
  });

  it('skips a server row whose channel is null and draws the Add by RSS row with no separator', () => {
    const hidden = serverEntry(1, null);
    const rss = addByRssEntry({
      id: 'only',
      idText: 'only-text',
      channelIdText: 'feed-only',
      channelTitle: 'Only Feed',
      channelImageUrl: 'https://example.com/only.png',
      bundle: { id: 'bundle-only' },
    });

    render(<surface.Nodes entries={[hidden.entry, rss.entry]} viewSelected="rows" />);

    expect(surface.serverRow).not.toHaveBeenCalled();
    expect(screen.queryByTestId(surface.serverRowTestId)).toBeNull();
    expect(surface.addByRssRow).toHaveBeenCalledTimes(1);
    const row = screen.getByTestId(surface.addByRssRowTestId);
    expect(row.previousElementSibling).toBeNull();
    expect(row.nextElementSibling).toBeNull();
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
  });

  it('passes each Add by RSS row its own fields and a shared recent list context', () => {
    const { server, rssA, rssB, entries } = mixedEntries();

    render(<surface.Nodes entries={entries} viewSelected="rows" showChannelInfo />);

    expect(surface.serverRow).toHaveBeenCalledTimes(1);
    expect(surface.serverRow).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: server.channel,
        item: server.item,
        showChannelInfo: true,
      })
    );
    expect(surface.addByRssRow).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        itemIdText: 'a-text',
        channelTitle: 'Feed One',
        channelImageUrl: 'https://example.com/a.png',
        bundle: rssA.item.bundle,
        indexItem: rssA.item,
        showChannelInfo: true,
        listContext: {
          feedIdText: 'feed-1',
          itemIdTexts: ['a-text', 'b-text'],
          currentIndex: 0,
          sortOrder: 'recent',
        },
      })
    );
    expect(surface.addByRssRow).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        itemIdText: 'b-text',
        channelTitle: 'Feed Two',
        channelImageUrl: 'https://example.com/b.png',
        bundle: rssB.item.bundle,
        indexItem: rssB.item,
        showChannelInfo: true,
        listContext: {
          feedIdText: 'feed-1',
          itemIdTexts: ['a-text', 'b-text'],
          currentIndex: 1,
          sortOrder: 'recent',
        },
      })
    );
  });

  it('renders grid cards for those three entries and no row separators', () => {
    const { channel, server, rssA, rssB, entries } = mixedEntries();

    render(<surface.Nodes entries={entries} viewSelected="grid" />);

    expect(screen.queryByRole('separator')).toBeNull();
    expect(surface.serverRow).not.toHaveBeenCalled();
    expect(surface.addByRssRow).not.toHaveBeenCalled();
    expect(surface.serverGrid).toHaveBeenCalledTimes(1);
    expect(surface.serverGrid).toHaveBeenCalledWith(
      expect.objectContaining({
        channel,
        item: server.item,
      })
    );
    expect(surface.addByRssGrid).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ item: rssA.item })
    );
    expect(surface.addByRssGrid).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ item: rssB.item })
    );
  });

  it('passes showChannelInfo false to the server row and the Add by RSS row', () => {
    const server = serverEntry(1, { id: 'channel-1' });
    const rss = addByRssEntry({
      id: 'a',
      idText: 'a-text',
      channelIdText: 'feed-1',
      channelTitle: 'Feed One',
      channelImageUrl: 'https://example.com/a.png',
      bundle: { id: 'bundle-a' },
    });

    render(
      <surface.Nodes
        entries={[server.entry, rss.entry]}
        viewSelected="rows"
        showChannelInfo={false}
      />
    );

    expect(surface.serverRow).toHaveBeenCalledWith(
      expect.objectContaining({ showChannelInfo: false })
    );
    expect(surface.addByRssRow).toHaveBeenCalledWith(
      expect.objectContaining({ showChannelInfo: false })
    );
  });
});
