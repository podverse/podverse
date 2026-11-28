import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import type { SubscribedItemEntry } from '../../utils/subscribed/mergeSubscribedItems';
import type { ViewSelectedOption } from '../ViewSelector/ViewSelector';
import { CoreTracks } from './Artist/Album/Track/CoreTracks';
import { CoreEpisodes } from './Podcast/Episodes/CoreEpisodes';

type ItemPageProps = ComponentProps<typeof CoreEpisodes>;

type SubscribedStubProps = {
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
};

type CoreStubProps = {
  channel: DTOChannel | null;
  items: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
};

// Mocked nodes do not read item or entry fields, so the fixtures stay partial.
const itemsOne = [{ id: 1 }] as unknown as DTOItem[];
const itemsTwo = [{ id: 2 }] as unknown as DTOItem[];
const entriesEmpty: readonly SubscribedItemEntry[] = [];
const entriesServer = [{ source: 'server' }] as unknown as SubscribedItemEntry[];

const hoisted = vi.hoisted(() => ({
  setModalAuthLogin: vi.fn(),
  scrollMainToTop: vi.fn(),
  checkBackNavFlag: vi.fn(() => false),
  recordSubscribedEpisode: vi.fn<(props: SubscribedStubProps) => void>(),
  recordSubscribedTrack: vi.fn<(props: SubscribedStubProps) => void>(),
  recordCoreEpisode: vi.fn<(props: CoreStubProps) => void>(),
  recordCoreTrack: vi.fn<(props: CoreStubProps) => void>(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../../contexts/Modals', () => ({
  useModals: () => ({ setModalAuthLogin: hoisted.setModalAuthLogin }),
}));

vi.mock('../../utils/scroll', () => ({
  scrollMainToTop: hoisted.scrollMainToTop,
}));

vi.mock('../../contexts/Navigation', () => ({
  checkBackNavFlag: hoisted.checkBackNavFlag,
}));

vi.mock('../Subscribed/SubscribedEpisodeNodes', () => ({
  SubscribedEpisodeNodes: (props: SubscribedStubProps) => {
    hoisted.recordSubscribedEpisode(props);
    return <div data-testid="subscribed-episode-nodes" />;
  },
}));

vi.mock('../Subscribed/SubscribedTrackNodes', () => ({
  SubscribedTrackNodes: (props: SubscribedStubProps) => {
    hoisted.recordSubscribedTrack(props);
    return <div data-testid="subscribed-track-nodes" />;
  },
}));

vi.mock('./Podcast/Episodes/CoreEpisodeNodes', () => ({
  CoreEpisodeNodes: (props: CoreStubProps) => {
    hoisted.recordCoreEpisode(props);
    return <div data-testid="core-episode-nodes" />;
  },
}));

vi.mock('./Artist/Album/Track/CoreTrackNodes', () => ({
  CoreTrackNodes: (props: CoreStubProps) => {
    hoisted.recordCoreTrack(props);
    return <div data-testid="core-track-nodes" />;
  },
}));

function itemPageProps(items: DTOItem[], overrides: Partial<ItemPageProps> = {}): ItemPageProps {
  return {
    channel: null,
    items,
    page: 1,
    setPage: vi.fn<(page: number) => void>(),
    showChannelInfo: true,
    totalPages: 1,
    viewSelected: 'rows',
    ...overrides,
  };
}

beforeEach(() => {
  hoisted.setModalAuthLogin.mockClear();
  hoisted.scrollMainToTop.mockClear();
  hoisted.checkBackNavFlag.mockReset();
  hoisted.checkBackNavFlag.mockImplementation(() => false);
  hoisted.recordSubscribedEpisode.mockClear();
  hoisted.recordSubscribedTrack.mockClear();
  hoisted.recordCoreEpisode.mockClear();
  hoisted.recordCoreTrack.mockClear();
});

afterEach(() => {
  cleanup();
});

function lockSubscribedItemPage(options: {
  name: string;
  Page: ComponentType<ItemPageProps>;
  subscribedTestId: string;
  coreTestId: string;
  recordSubscribed: (props: SubscribedStubProps) => void;
  recordCore: (props: CoreStubProps) => void;
}) {
  const { name, Page, subscribedTestId, coreTestId, recordSubscribed, recordCore } = options;

  describe(name, () => {
    it('shows the login message and opens the login modal', () => {
      render(<Page {...itemPageProps(itemsOne, { showSubscribeMessage: true })} />);

      expect(screen.getByText('login_for_subscriptions')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'login' }));

      expect(hoisted.setModalAuthLogin).toHaveBeenCalledWith({ isOpen: true });
      expect(screen.queryByTestId(subscribedTestId)).toBeNull();
      expect(screen.queryByTestId(coreTestId)).toBeNull();
    });

    it('renders core nodes when entries are omitted', () => {
      render(<Page {...itemPageProps(itemsOne)} />);

      expect(screen.queryByTestId(subscribedTestId)).toBeNull();
      expect(recordCore).toHaveBeenCalledWith({
        channel: null,
        items: itemsOne,
        viewSelected: 'rows',
        showChannelInfo: true,
      });
    });

    it('renders subscribed nodes when entries is an empty array', () => {
      render(<Page {...itemPageProps(itemsOne, { entries: entriesEmpty })} />);

      expect(recordSubscribed).toHaveBeenCalledWith({
        entries: entriesEmpty,
        viewSelected: 'rows',
        showChannelInfo: true,
      });
      expect(screen.queryByTestId(coreTestId)).toBeNull();
    });

    it('renders subscribed nodes when entries has rows', () => {
      render(<Page {...itemPageProps(itemsOne, { entries: entriesServer })} />);

      expect(recordSubscribed).toHaveBeenCalledWith({
        entries: entriesServer,
        viewSelected: 'rows',
        showChannelInfo: true,
      });
      expect(screen.queryByTestId(coreTestId)).toBeNull();
    });

    it('scrolls to the top after the first items change when this is not a back navigation', () => {
      const { rerender } = render(<Page {...itemPageProps(itemsOne)} />);
      expect(hoisted.scrollMainToTop).not.toHaveBeenCalled();

      rerender(<Page {...itemPageProps(itemsTwo)} />);
      expect(hoisted.scrollMainToTop).toHaveBeenCalledTimes(1);
    });

    it('skips one scroll after a back navigation, then scrolls on the next items change', () => {
      hoisted.checkBackNavFlag.mockReturnValueOnce(true);
      const { rerender } = render(<Page {...itemPageProps(itemsOne)} />);

      rerender(<Page {...itemPageProps(itemsTwo)} />);
      expect(hoisted.scrollMainToTop).not.toHaveBeenCalled();

      rerender(<Page {...itemPageProps([...itemsOne])} />);
      expect(hoisted.scrollMainToTop).toHaveBeenCalledTimes(1);
    });

    it('scrolls when entries change and ignores an items change for the same entries', () => {
      const { rerender } = render(
        <Page {...itemPageProps(itemsOne, { entries: entriesServer })} />
      );

      rerender(<Page {...itemPageProps(itemsTwo, { entries: entriesServer })} />);
      expect(hoisted.scrollMainToTop).not.toHaveBeenCalled();

      rerender(<Page {...itemPageProps(itemsTwo, { entries: [...entriesServer] })} />);
      expect(hoisted.scrollMainToTop).toHaveBeenCalledTimes(1);
    });

    it('scrolls after an items change while the login message is showing', () => {
      const { rerender } = render(
        <Page {...itemPageProps(itemsOne, { showSubscribeMessage: true })} />
      );
      expect(hoisted.scrollMainToTop).not.toHaveBeenCalled();

      rerender(<Page {...itemPageProps(itemsTwo, { showSubscribeMessage: true })} />);
      expect(hoisted.scrollMainToTop).toHaveBeenCalledTimes(1);
    });
  });
}

lockSubscribedItemPage({
  name: 'CoreEpisodes',
  Page: CoreEpisodes,
  subscribedTestId: 'subscribed-episode-nodes',
  coreTestId: 'core-episode-nodes',
  recordSubscribed: hoisted.recordSubscribedEpisode,
  recordCore: hoisted.recordCoreEpisode,
});

lockSubscribedItemPage({
  name: 'CoreTracks',
  Page: CoreTracks,
  subscribedTestId: 'subscribed-track-nodes',
  coreTestId: 'core-track-nodes',
  recordSubscribed: hoisted.recordSubscribedTrack,
  recordCore: hoisted.recordCoreTrack,
});
