import type { CommandLineArgs } from '@workers/commands/index.js';
import { getCatalogConfig, getOpmlImportConfig } from '@workers/config/index.js';
import { getActiveMQArtemisService } from '@workers/factories/activeMQArtemisService.js';
import { getLoggerService } from '@workers/factories/loggerService.js';
import { getPodcastIndexService } from '@workers/factories/podcastIndexService.js';
import { cacheGetJson, cacheSetJson } from '@workers/lib/keyvaldb/keyvaldb.js';
import {
  errorMessage,
  isMQQueueNameParamKey,
  readMessageBody,
  readQueueNameParam,
} from '@workers/lib/mq/mqQueueNameParam.js';
import { setOpmlImportCacheEntry } from '@workers/lib/opmlImportCache.js';
import type { EventContext, Receiver } from 'rhea';

import type { CacheSetJson, MQQueueNameParamKey } from '@podverse/helpers';
import { emptyOpmlImportTotals, MQ_QUEUES, sleep } from '@podverse/helpers';
import type { MQOpmlImportMessage } from '@podverse/mq';
import { createActiveMQShutdown, processOpmlImportJob } from '@podverse/mq';

const allowedQueueParamKeys: MQQueueNameParamKey[] = ['opml-import'];

const cacheSetJsonAdapter: CacheSetJson = (key, value, ttlSeconds) =>
  cacheSetJson(key, value, ttlSeconds ?? undefined);

type OpmlImportMessageHandlerParams = {
  context: EventContext;
  receiver: Receiver;
  queueName: string;
  maxFeedsPerHour: number;
  isDev: boolean;
  logger: {
    info: (message: string, meta?: Record<string, unknown>) => void;
    logError: (message: string, error: Error | unknown) => void;
  };
  activeMQArtemisService: Parameters<typeof processOpmlImportJob>[0]['activeMQArtemisService'];
  podcastGetByFeedUrl: Parameters<typeof processOpmlImportJob>[0]['podcastGetByFeedUrl'];
  cacheGetJsonAdapter: typeof cacheGetJson;
  cacheSetJsonAdapter: CacheSetJson;
};

const parseRequiredOpmlImportMessage = (bodyStr: string): MQOpmlImportMessage => {
  const message: MQOpmlImportMessage = JSON.parse(bodyStr);
  const { accountId, requestId, feeds } = message;
  if (!accountId || !requestId || !Array.isArray(feeds)) {
    throw new Error(`Missing required OPML import fields in message ${bodyStr}`);
  }
  return message;
};

export const handleOpmlImportMessage = async (
  params: OpmlImportMessageHandlerParams
): Promise<void> => {
  const {
    context,
    receiver,
    queueName,
    maxFeedsPerHour,
    isDev,
    logger,
    activeMQArtemisService,
    podcastGetByFeedUrl,
    cacheGetJsonAdapter,
    cacheSetJsonAdapter,
  } = params;
  const bodyStr = readMessageBody(context.message?.body);
  let message: MQOpmlImportMessage | null = null;

  try {
    message = parseRequiredOpmlImportMessage(bodyStr);
    const { accountId, requestId, feeds } = message;

    if (isDev) {
      logger.info('mqOpmlImportRun: import started', {
        accountId,
        requestId,
        feedCount: feeds.length,
        queueName,
      });
    }

    await processOpmlImportJob({
      accountId,
      requestId,
      feeds,
      maxFeedsPerHour,
      cacheGetJson: cacheGetJsonAdapter,
      cacheSetJson: cacheSetJsonAdapter,
      activeMQArtemisService,
      podcastGetByFeedUrl,
      enqueueDownstreamJobs: true,
      addByRSSEnabled: getCatalogConfig().addByRSSEnabled,
      catalogPodcastIndexIdAllowlist: getCatalogConfig().podcastIndexIdAllowlist,
    });

    if (isDev) {
      logger.info('mqOpmlImportRun: import finished', {
        accountId,
        requestId,
        queueName,
      });
    }

    context.delivery?.accept();
    receiver.add_credit(1);
  } catch (error) {
    logger.logError('mqOpmlImportRun: error processing message', error);
    try {
      if (message?.accountId && message?.requestId) {
        await setOpmlImportCacheEntry({
          requestId: message.requestId,
          accountId: message.accountId,
          status: 'failed',
          totals: emptyOpmlImportTotals(message.feeds?.length ?? 0),
          results: [],
          error: errorMessage(error),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (cacheError) {
      logger.logError('mqOpmlImportRun: failed to update cache entry', cacheError);
    }
    context.delivery?.reject({
      condition: 'podverse:processing-error',
      description: errorMessage(error),
    });
    receiver.add_credit(1);
  }
};

export const mqOpmlImportRun = async (args: CommandLineArgs) => {
  const mqQueueNameParamKey = readQueueNameParam(args.q);
  if (!mqQueueNameParamKey) {
    throw new Error('queueName (-q) parameter is required');
  }

  if (
    !isMQQueueNameParamKey(mqQueueNameParamKey) ||
    !allowedQueueParamKeys.includes(mqQueueNameParamKey)
  ) {
    throw new Error(`Invalid queueName. Allowed values are: ${allowedQueueParamKeys.join(', ')}`);
  }

  const mqConstantMessageOptions = MQ_QUEUES[mqQueueNameParamKey];
  const activeMQArtemisService = getActiveMQArtemisService();
  const loggerService = getLoggerService();
  const podcastIndexService = getPodcastIndexService();
  const maxFeedsPerHour = getOpmlImportConfig().maxFeedsPerHour;
  const isDev = process.env.NODE_ENV === 'development';

  await activeMQArtemisService.initialize();

  await activeMQArtemisService.consumeMessages(
    mqConstantMessageOptions.queueName,
    async (context, receiver) => {
      await handleOpmlImportMessage({
        context,
        receiver,
        queueName: mqConstantMessageOptions.queueName,
        maxFeedsPerHour,
        isDev,
        logger: loggerService,
        activeMQArtemisService,
        podcastGetByFeedUrl: (feedUrl) => podcastIndexService.podcastGetByFeedUrl(feedUrl),
        cacheGetJsonAdapter: cacheGetJson,
        cacheSetJsonAdapter,
      });
    }
  );

  let keepRunning = true;

  const { unregister } = createActiveMQShutdown(activeMQArtemisService, console, () => {
    keepRunning = false;
  });

  while (keepRunning) {
    await sleep(1000);
  }

  unregister();
};
