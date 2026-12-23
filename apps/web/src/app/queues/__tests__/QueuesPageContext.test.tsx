import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DTOQueueResource } from '@podverse/helpers';
import { MediumEnum } from '@podverse/helpers';

import {
  makeItem,
  makeQueue,
  makeQueueResource as makeQueueResourceFixture,
} from '../../../test/dtoFixtures';
import { QueuesPageContextProvider, useQueuesPageContext } from '../QueuesPageContext';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((innerResolve) => {
    resolve = innerResolve;
  });
  return { promise, resolve };
}

const hoisted = vi.hoisted(() => ({
  account: { loggedInAccount: { id: 1, id_text: 'account-1' } },
  config: { public: { catalog: { musicEnabled: true } } },
  api: {
    reqQueueGetAllForAccountPrivate: vi.fn(),
    reqQueueResourcesGetNowPlayingByQueueIdText: vi.fn(),
    reqQueueResourcesGetAllUpcomingByQueueIdText: vi.fn(),
  },
}));

vi.mock('../../../contexts/Account', () => ({
  useAccount: () => hoisted.account,
}));

vi.mock('../../../contexts/Config', () => ({
  useConfig: () => hoisted.config,
}));

vi.mock('../../../factories/apiRequestService', () => ({
  getApiRequestService: () => hoisted.api,
}));

const avQueue = makeQueue({ id_text: 'queue-av', medium_id: MediumEnum.AV });
const musicQueue = makeQueue({ id_text: 'queue-music', medium_id: MediumEnum.Music });

const makeQueueResource = (
  overrides: Parameters<typeof makeQueueResourceFixture>[0] = {}
): DTOQueueResource => {
  const row = makeQueueResourceFixture(overrides);
  if (row.item === null) {
    throw new Error('QueuesPageContext test rows need an item');
  }
  return { ...row, item: row.item };
};

const avRow = makeQueueResource({
  id: 10,
  item: makeItem({ id: 10, id_text: 'old-av-item', title: 'Old AV Row' }),
  list_position: '1',
});
const musicRow = makeQueueResource({
  id: 20,
  item: makeItem({ id: 20, id_text: 'music-item', title: 'Music Row' }),
  list_position: '1',
});

function Probe() {
  const { filterParams, isLoading, queueResources, setFilterParams } = useQueuesPageContext();
  return (
    <div>
      <span data-testid="medium">{filterParams.medium}</span>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="rows">{queueResources.map((row) => row.id).join(',')}</span>
      <button type="button" onClick={() => setFilterParams({ medium: 'music' })}>
        music
      </button>
    </div>
  );
}

function renderProvider() {
  return render(
    <QueuesPageContextProvider
      initialQueryParams={{ medium: 'av' }}
      mediumTabsVisible
      ssrQueues={[avQueue, musicQueue]}
    >
      <Probe />
    </QueuesPageContextProvider>
  );
}

describe('QueuesPageContextProvider queue loading', () => {
  beforeEach(() => {
    hoisted.api.reqQueueGetAllForAccountPrivate.mockReset();
    hoisted.api.reqQueueResourcesGetNowPlayingByQueueIdText.mockReset();
    hoisted.api.reqQueueResourcesGetAllUpcomingByQueueIdText.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('ignores a stale medium response after the listener switches medium', async () => {
    const avNowPlaying = deferred<DTOQueueResource | null>();
    const avUpcoming = deferred<DTOQueueResource[]>();
    const musicNowPlaying = deferred<DTOQueueResource | null>();
    const musicUpcoming = deferred<DTOQueueResource[]>();

    hoisted.api.reqQueueResourcesGetNowPlayingByQueueIdText.mockImplementation(
      (queueIdText: string) => {
        if (queueIdText === avQueue.id_text) {
          return avNowPlaying.promise;
        }
        if (queueIdText === musicQueue.id_text) {
          return musicNowPlaying.promise;
        }
        return Promise.resolve(null);
      }
    );
    hoisted.api.reqQueueResourcesGetAllUpcomingByQueueIdText.mockImplementation(
      (queueIdText: string) => {
        if (queueIdText === avQueue.id_text) {
          return avUpcoming.promise;
        }
        if (queueIdText === musicQueue.id_text) {
          return musicUpcoming.promise;
        }
        return Promise.resolve([]);
      }
    );

    renderProvider();

    await waitFor(() => {
      expect(hoisted.api.reqQueueResourcesGetNowPlayingByQueueIdText).toHaveBeenCalledWith(
        avQueue.id_text
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'music' }));
    expect(screen.getByTestId('medium').textContent).toBe('music');

    await waitFor(() => {
      expect(hoisted.api.reqQueueResourcesGetNowPlayingByQueueIdText).toHaveBeenCalledWith(
        musicQueue.id_text
      );
    });

    musicNowPlaying.resolve(null);
    musicUpcoming.resolve([musicRow]);

    await waitFor(() => {
      expect(screen.getByTestId('rows').textContent).toBe('20');
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });

    avNowPlaying.resolve(null);
    avUpcoming.resolve([avRow]);
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByTestId('rows').textContent).toBe('20');
    expect(screen.getByTestId('loading').textContent).toBe('false');
  });

  it('clears the previous medium rows at the start of a medium switch', async () => {
    const avNowPlaying = deferred<DTOQueueResource | null>();
    const avUpcoming = deferred<DTOQueueResource[]>();
    const musicNowPlaying = deferred<DTOQueueResource | null>();
    const musicUpcoming = deferred<DTOQueueResource[]>();

    hoisted.api.reqQueueResourcesGetNowPlayingByQueueIdText.mockImplementation(
      (queueIdText: string) =>
        queueIdText === avQueue.id_text ? avNowPlaying.promise : musicNowPlaying.promise
    );
    hoisted.api.reqQueueResourcesGetAllUpcomingByQueueIdText.mockImplementation(
      (queueIdText: string) =>
        queueIdText === avQueue.id_text ? avUpcoming.promise : musicUpcoming.promise
    );

    renderProvider();

    avNowPlaying.resolve(null);
    avUpcoming.resolve([avRow]);

    await waitFor(() => {
      expect(screen.getByTestId('rows').textContent).toBe('10');
    });

    fireEvent.click(screen.getByRole('button', { name: 'music' }));

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('true');
    });
    expect(screen.getByTestId('rows').textContent).toBe('');
  });
});
