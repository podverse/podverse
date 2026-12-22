import type { PodcastIndexService } from '@podverse/external-services-podcast-index';

/**
 * Minimal mock for test-assets mode. Never calls the network.
 * remoteItemParser only uses podcastGetByGuid(); returning null means no remote items are queued.
 */
export function createMockPodcastIndexService(): PodcastIndexService {
  const mock: PodcastIndexService = Object.assign(Object.create(null), {
    podcastGetByGuid: async (): Promise<null> => null,
  });
  return mock;
}
