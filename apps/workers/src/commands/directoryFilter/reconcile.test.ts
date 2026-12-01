import { afterEach, describe, expect, it, vi } from 'vitest';

const { ensureMock, loggerInfoMock, readPageMock } = vi.hoisted(() => ({
  ensureMock: vi.fn(),
  loggerInfoMock: vi.fn(),
  readPageMock: vi.fn(),
}));

vi.mock('@workers/factories/logger.js', () => ({
  getLogger: () => ({
    error: vi.fn(),
    info: loggerInfoMock,
    warn: vi.fn(),
  }),
}));

vi.mock('@podverse/directory-filter-index', () => ({
  DIRECTORY_FILTER_BATCH_SIZE: 100,
  DIRECTORY_FILTER_INDEX_UIDS: [
    'directory-channels',
    'directory-items',
    'directory-clips',
    'directory-playlists',
    'directory-accounts',
    'directory-people',
  ],
  ensureDirectoryFilterIndexSettings: ensureMock,
  readDirectoryFilterReconcilePage: readPageMock,
}));

import {
  initDirectoryFilterEngine,
  resetDirectoryFilterEngineForTests,
} from '@podverse/directory-filter-engine';

import { directoryFilterReconcile } from './reconcile.js';

describe('directoryFilterReconcile', () => {
  afterEach(() => {
    resetDirectoryFilterEngineForTests();
    ensureMock.mockReset();
    readPageMock.mockReset();
    loggerInfoMock.mockReset();
  });

  it('logs that the engine is off and does not query', async () => {
    initDirectoryFilterEngine({ enabled: false, mode: 'column' });

    await directoryFilterReconcile({ _: [] });

    expect(loggerInfoMock).toHaveBeenCalledWith('directory filter engine off');
    expect(readPageMock).not.toHaveBeenCalled();
    expect(ensureMock).not.toHaveBeenCalled();
  });
});
