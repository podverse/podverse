import { describe, expect, it, vi } from 'vitest';

import type { ILoggerLike } from '@podverse/helpers-backend';

import { createPodcastIndexServiceForDirectory, PodcastIndexService } from './index.js';
import {
  feedIdUsesLocalDirectory,
  feedUrlUsesLocalDirectory,
  podcastIndexDirectorySplitActive,
} from './splitPodcastIndexDirectory.js';

const loggerService: ILoggerLike = {
  addRemoteTransport: () => undefined,
  debug: () => undefined,
  error: () => undefined,
  info: () => undefined,
  logError: () => undefined,
  warn: () => undefined,
};

const createService = (baseUrl: string): PodcastIndexService =>
  new PodcastIndexService({
    userAgent: 'podverse-test',
    authKey: 'key',
    baseUrl,
    secretKey: 'secret',
    loggerService,
  });

describe('podcastIndexDirectorySplitActive', () => {
  it('splits only when the public directory URL is set and different', () => {
    expect(podcastIndexDirectorySplitActive('http://localhost:4300/api/1.0', undefined)).toBe(
      false
    );
    expect(podcastIndexDirectorySplitActive('http://localhost:4300/api/1.0', '')).toBe(false);
    expect(
      podcastIndexDirectorySplitActive(
        'https://api.podcastindex.org/api/1.0',
        'https://api.podcastindex.org/api/1.0'
      )
    ).toBe(false);
    expect(
      podcastIndexDirectorySplitActive(
        'http://localhost:4300/api/1.0',
        'https://api.podcastindex.org/api/1.0'
      )
    ).toBe(true);
  });
});

describe('feed directory routing', () => {
  it('keeps corpus ids on the local directory and live ids on the public directory', () => {
    expect(feedIdUsesLocalDirectory(920666)).toBe(false);
    expect(feedIdUsesLocalDirectory(2_000_000_001)).toBe(true);
  });

  it('keeps loopback feed urls on the local directory', () => {
    expect(feedUrlUsesLocalDirectory('http://localhost:4300/feeds/amber.xml')).toBe(true);
    expect(feedUrlUsesLocalDirectory('https://feeds.example/show.xml')).toBe(false);
  });
});

describe('SplitPodcastIndexDirectory', () => {
  it('searches the public directory, keeps a corpus id local, and sends a live id to the public directory', async () => {
    const directory = createService('http://localhost:4300/api/1.0');
    const publicDirectory = createService('https://api.podcastindex.org/api/1.0');
    const searchPodcasts = vi
      .spyOn(publicDirectory, 'searchPodcasts')
      .mockResolvedValue({
        status: 'true',
        feeds: [],
        count: 0,
        query: 'the launch',
        description: '',
      });
    const localSearch = vi.spyOn(directory, 'searchPodcasts');
    const localById = vi
      .spyOn(directory, 'podcastGetById')
      .mockResolvedValue({ feed: { id: 2_000_000_001 } });
    const publicById = vi
      .spyOn(publicDirectory, 'podcastGetById')
      .mockResolvedValue({ feed: { id: 920666 } });

    const service = createPodcastIndexServiceForDirectory({
      directory,
      publicDirectory,
      searchUsesPublicDirectory: true,
    });

    await service.searchPodcasts('the launch');
    await service.podcastGetById(2_000_000_001);
    await service.podcastGetById(920666);

    expect(searchPodcasts).toHaveBeenCalledOnce();
    expect(localSearch).not.toHaveBeenCalled();
    expect(localById).toHaveBeenCalledWith(2_000_000_001);
    expect(publicById).toHaveBeenCalledWith(920666);
  });

  it('leaves worker catalog search on the linked directory', async () => {
    const directory = createService('http://localhost:4300/api/1.0');
    const publicDirectory = createService('https://api.podcastindex.org/api/1.0');
    const localSearch = vi
      .spyOn(directory, 'searchPodcasts')
      .mockResolvedValue({ status: 'true', feeds: [], count: 0, query: 'amber', description: '' });
    const publicSearch = vi.spyOn(publicDirectory, 'searchPodcasts');

    const service = createPodcastIndexServiceForDirectory({
      directory,
      publicDirectory,
      searchUsesPublicDirectory: false,
    });

    await service.searchPodcasts('amber');

    expect(localSearch).toHaveBeenCalledOnce();
    expect(publicSearch).not.toHaveBeenCalled();
  });

  it('returns the linked directory when no public directory is configured', () => {
    const directory = createService('https://api.podcastindex.org/api/1.0');
    expect(
      createPodcastIndexServiceForDirectory({
        directory,
        publicDirectory: null,
        searchUsesPublicDirectory: true,
      })
    ).toBe(directory);
  });
});
