import type { CommandLineArgs } from '@workers/commands/index.js';
import { getParserConsumerConfig } from '@workers/config/index.js';
import { getActiveMQArtemisService } from '@workers/factories/activeMQArtemisService.js';
import { isMQQueueNameParamKey, readQueueNameParam } from '@workers/lib/mq/mqQueueNameParam.js';

import {
  FEED_PARSE_MAX_MINUTES,
  MQ_QUEUES,
  ONE_MINUTE_MS,
  sleep,
  validMQQueueNamesParamKeys,
} from '@podverse/helpers';
import { createActiveMQShutdown, mqRSSRunParser as mqRSSRunParserFunction } from '@podverse/mq';

export const mqRSSRunParser = async (args: CommandLineArgs) => {
  const mqQueueNameParamKey = readQueueNameParam(args.q);
  if (!mqQueueNameParamKey) {
    throw new Error('queueName (-q) parameter is required');
  }

  if (!isMQQueueNameParamKey(mqQueueNameParamKey)) {
    throw new Error(
      `Invalid queueName. Allowed values are: ${validMQQueueNamesParamKeys.join(', ')}`
    );
  }

  const mqConstantMessageOptions = MQ_QUEUES[mqQueueNameParamKey];
  const { inFlightFilePath } = getParserConsumerConfig();

  const activeMQArtemisService = getActiveMQArtemisService();
  await mqRSSRunParserFunction(activeMQArtemisService, mqConstantMessageOptions.queueName, {
    handlerTimeoutMs: FEED_PARSE_MAX_MINUTES * ONE_MINUTE_MS,
    ...(inFlightFilePath !== undefined && inFlightFilePath.trim() !== ''
      ? { inFlightFilePath }
      : {}),
  });

  let keepRunning = true;

  const { unregister } = createActiveMQShutdown(activeMQArtemisService, console, () => {
    keepRunning = false;
  });

  while (keepRunning) {
    await sleep(1000);
  }

  unregister();
};
