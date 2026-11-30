import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import {
  CommonTrackListItemRow,
  CommonTrackListNodes,
} from '../Artist/Album/Track/CommonTrackNodes';
import {
  CommonEpisodeListItemRow,
  CommonEpisodeListNodes,
} from '../Podcast/Episode/CommonEpisodeNodes';

import styles from '../../../styles/components/Common/List/ListNodes.module.scss';

type CapturedRegularRow = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
  playlist_id_text: null;
};

type CapturedGridNode = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
};

type CapturedLiveRow = {
  channel: DTOChannel;
  item: DTOItem;
  live_item: { id: number };
  showChannelInfo?: boolean;
  showLiveItemStatus: boolean;
};

type ItemRowProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
};

type NodesProps = {
  channel: DTOChannel | null;
  items: DTOItem[];
  viewSelected: 'rows' | 'grid';
  showChannelInfo?: boolean;
};

const recorded = vi.hoisted(() => {
  const episodeRows: CapturedRegularRow[] = [];
  const episodeGrids: CapturedGridNode[] = [];
  const trackRows: CapturedRegularRow[] = [];
  const trackGrids: CapturedGridNode[] = [];
  const liveRows: CapturedLiveRow[] = [];
  return { episodeRows, episodeGrids, trackRows, trackGrids, liveRows };
});

vi.mock('../Podcast/Episode/CommonEpisodeRow', () => ({
  CommonEpisodeListRow: (props: CapturedRegularRow) => {
    recorded.episodeRows.push(props);
    return <div data-testid="episode-row" />;
  },
}));

vi.mock('../Podcast/Episode/CommonEpisodeGridNode', () => ({
  CommonEpisodeListGridNode: (props: CapturedGridNode) => {
    recorded.episodeGrids.push(props);
    return <div data-testid="episode-grid" />;
  },
}));

vi.mock('../Artist/Album/Track/CommonTrackListRow', () => ({
  CommonTrackListRow: (props: CapturedRegularRow) => {
    recorded.trackRows.push(props);
    return <div data-testid="track-row" />;
  },
}));

vi.mock('../Artist/Album/Track/CommonTrackGridNode', () => ({
  CommonTrackListGridNode: (props: CapturedGridNode) => {
    recorded.trackGrids.push(props);
    return <div data-testid="track-grid" />;
  },
}));

vi.mock('../../List/LiveItem/ListLiveItemRow', () => ({
  ListLiveItemRow: (props: CapturedLiveRow) => {
    recorded.liveRows.push(props);
    return <div data-testid="live-row" />;
  },
}));

function createChannel(id_text: string): DTOChannel {
  // DTOChannel has many required fields this list never reads.
  return { id_text } as unknown as DTOChannel;
}

function createItem(fields: {
  id: number;
  channel?: DTOChannel;
  live_item?: { id: number };
}): DTOItem {
  // DTOItem has many required fields this list never reads.
  return {
    id: fields.id,
    channel: fields.channel,
    live_item: fields.live_item,
  } as unknown as DTOItem;
}

function itemsWithOwnChannels(): DTOItem[] {
  return [createChannel('own-1'), createChannel('own-2'), createChannel('own-3')].map(
    (ownChannel, index) => createItem({ id: index + 1, channel: ownChannel })
  );
}

function itemsMissingMiddleChannel(): {
  c1: DTOChannel;
  c3: DTOChannel;
  first: DTOItem;
  third: DTOItem;
  items: DTOItem[];
} {
  const c1 = createChannel('c1');
  const c3 = createChannel('c3');
  const first = createItem({ id: 1, channel: c1 });
  const third = createItem({ id: 3, channel: c3 });
  return {
    c1,
    c3,
    first,
    third,
    items: [first, createItem({ id: 2 }), third],
  };
}

function expectSeparatorPattern(testId: string, hasSeparatorAfter: boolean[]): void {
  const rowNodes = screen.getAllByTestId(testId);
  expect(rowNodes).toHaveLength(hasSeparatorAfter.length);
  const trailingCount = hasSeparatorAfter.filter((hasSeparator) => hasSeparator).length;
  const leadingCount = rowNodes.length > 0 ? 1 : 0;
  expect(rowNodes[0]?.parentElement?.querySelectorAll('hr')).toHaveLength(
    trailingCount + leadingCount
  );
  if (rowNodes.length > 0) {
    expect(rowNodes[0]?.previousElementSibling?.tagName).toBe('HR');
  }
  hasSeparatorAfter.forEach((hasSeparator, index) => {
    const next = rowNodes[index]?.nextElementSibling;
    if (hasSeparator) {
      expect(next?.tagName).toBe('HR');
      return;
    }
    expect(next).toBeNull();
  });
}

function describeCommonItemList(options: {
  name: string;
  ItemRow: ComponentType<ItemRowProps>;
  Nodes: ComponentType<NodesProps>;
  listClassName: string | undefined;
  rowTestId: string;
  gridTestId: string;
  rows: CapturedRegularRow[];
  grids: CapturedGridNode[];
}): void {
  const { name, ItemRow, Nodes, listClassName, rowTestId, gridTestId, rows, grids } = options;

  describe(name, () => {
    it('passes channel, item, showChannelInfo, and playlist_id_text null to the regular row when the item is not live', () => {
      const channel = createChannel('channel-1');
      const item = createItem({ id: 1, channel });

      render(<ItemRow channel={channel} item={item} showChannelInfo />);

      expect(rows).toEqual([
        {
          channel,
          item,
          showChannelInfo: true,
          playlist_id_text: null,
        },
      ]);
      expect(recorded.liveRows).toEqual([]);
    });

    it('passes the live item to ListLiveItemRow with showLiveItemStatus and skips the regular row', () => {
      const channel = createChannel('channel-1');
      const liveItem = { id: 9 };
      const item = createItem({ id: 4, live_item: liveItem });

      render(<ItemRow channel={channel} item={item} showChannelInfo />);

      expect(recorded.liveRows).toEqual([
        {
          channel,
          item,
          live_item: liveItem,
          showChannelInfo: true,
          showLiveItemStatus: true,
        },
      ]);
      expect(rows).toEqual([]);
    });

    it('renders three rows under the rows class, with a separator above the first row and after every row except the last, using the parent channel', () => {
      const channel = createChannel('parent');
      const items = itemsWithOwnChannels();
      const { container } = render(
        <Nodes channel={channel} items={items} showChannelInfo viewSelected="rows" />
      );

      expect(container.firstElementChild?.className).toBe(listClassName);
      expect(screen.getAllByTestId(rowTestId)[0]?.parentElement).toBe(container.firstElementChild);
      expectSeparatorPattern(rowTestId, [true, true, false]);
      expect(rows).toEqual(
        items.map((item) => ({
          channel,
          item,
          showChannelInfo: true,
          playlist_id_text: null,
        }))
      );
    });

    it('skips an item with no channel and does not place a separator after the last rendered row', () => {
      const { c1, c3, first, third, items } = itemsMissingMiddleChannel();
      render(<Nodes channel={null} items={items} showChannelInfo viewSelected="rows" />);

      expectSeparatorPattern(rowTestId, [true, false]);
      expect(rows).toEqual([
        {
          channel: c1,
          item: first,
          showChannelInfo: true,
          playlist_id_text: null,
        },
        {
          channel: c3,
          item: third,
          showChannelInfo: true,
          playlist_id_text: null,
        },
      ]);
    });

    it('renders a grid with the parent channel, no separator, and no row stub', () => {
      const channel = createChannel('parent');
      const items = itemsWithOwnChannels();
      const { container } = render(
        <Nodes channel={channel} items={items} showChannelInfo viewSelected="grid" />
      );

      expect(container.querySelectorAll('hr')).toHaveLength(0);
      expect(grids).toEqual(
        items.map((item) => ({
          channel,
          item,
          showChannelInfo: true,
        }))
      );
      expect(rows).toEqual([]);
      expect(recorded.liveRows).toEqual([]);
      expect(screen.queryAllByTestId(rowTestId)).toEqual([]);
      expect(screen.queryAllByTestId('live-row')).toEqual([]);
      expect(screen.getAllByTestId(gridTestId)).toHaveLength(items.length);
    });

    it('renders a grid with each item channel, skips an item with no channel, and uses no row stub', () => {
      const { c1, c3, first, third, items } = itemsMissingMiddleChannel();
      const { container } = render(
        <Nodes channel={null} items={items} showChannelInfo viewSelected="grid" />
      );

      expect(container.querySelectorAll('hr')).toHaveLength(0);
      expect(grids).toEqual([
        {
          channel: c1,
          item: first,
          showChannelInfo: true,
        },
        {
          channel: c3,
          item: third,
          showChannelInfo: true,
        },
      ]);
      expect(rows).toEqual([]);
      expect(recorded.liveRows).toEqual([]);
      expect(screen.queryAllByTestId(rowTestId)).toEqual([]);
      expect(screen.queryAllByTestId('live-row')).toEqual([]);
    });
  });
}

afterEach(() => {
  cleanup();
  recorded.episodeRows.length = 0;
  recorded.episodeGrids.length = 0;
  recorded.trackRows.length = 0;
  recorded.trackGrids.length = 0;
  recorded.liveRows.length = 0;
});

describeCommonItemList({
  name: 'Common episode list nodes',
  ItemRow: CommonEpisodeListItemRow,
  Nodes: CommonEpisodeListNodes,
  listClassName: styles.list,
  rowTestId: 'episode-row',
  gridTestId: 'episode-grid',
  rows: recorded.episodeRows,
  grids: recorded.episodeGrids,
});

describeCommonItemList({
  name: 'Common track list nodes',
  ItemRow: CommonTrackListItemRow,
  Nodes: CommonTrackListNodes,
  listClassName: styles.listTracks,
  rowTestId: 'track-row',
  gridTestId: 'track-grid',
  rows: recorded.trackRows,
  grids: recorded.trackGrids,
});
