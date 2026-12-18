import {
  createPodcastIndexServiceForDirectory,
  parsePodcastIndexClientOptionsFromEnv,
  podcastIndexDirectorySplitActive,
  PodcastIndexService,
} from '@podverse/external-services-podcast-index';

import { config } from '../config/index.js';
import { loggerService } from './loggerService.js';

const podcastIndexClientOptions = parsePodcastIndexClientOptionsFromEnv(process.env);

const createService = (baseUrl: string): PodcastIndexService =>
  new PodcastIndexService({
    userAgent: config.userAgent,
    authKey: config.podcastIndex.authKey,
    baseUrl,
    secretKey: config.podcastIndex.secretKey,
    loggerService,
    ...podcastIndexClientOptions,
  });

const directory = createService(config.podcastIndex.baseUrl);
const publicBaseUrl = config.podcastIndex.publicBaseUrl;
const publicDirectory =
  podcastIndexDirectorySplitActive(config.podcastIndex.baseUrl, publicBaseUrl) &&
  publicBaseUrl !== undefined
    ? createService(publicBaseUrl)
    : null;

export const podcastIndexService = createPodcastIndexServiceForDirectory({
  directory,
  publicDirectory,
  searchUsesPublicDirectory: true,
});
