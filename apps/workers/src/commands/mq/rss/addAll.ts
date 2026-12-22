import type { CommandLineArgs } from '@workers/commands/index.js';
import { getActiveMQArtemisService } from '@workers/factories/activeMQArtemisService.js';
import { isMQQueueNameParamKey, readQueueNameParam } from '@workers/lib/mq/mqQueueNameParam.js';

import { MQ_QUEUES, validMQQueueNamesParamKeys } from '@podverse/helpers';
import { mqRSSAddAll as mqRSSAddAllFunction } from '@podverse/mq';

export const mqRSSAddAll = async (args: CommandLineArgs) => {
  const mqQueueNameParamKey = readQueueNameParam(args.q);
  if (!mqQueueNameParamKey) {
    throw new Error('queueName (-q) parameter is required');
  }

  if (!isMQQueueNameParamKey(mqQueueNameParamKey)) {
    throw new Error(
      `Invalid queueName. Allowed values are: ${validMQQueueNamesParamKeys.join(', ')}`
    );
  }

  const forceParse = args.f === '';

  const mqConstantMessageOptions = MQ_QUEUES[mqQueueNameParamKey];
  await mqRSSAddAllFunction(
    getActiveMQArtemisService(),
    {
      ...mqConstantMessageOptions,
      closeAfterSend: true,
    },
    {
      forceParse,
      onDemandParserEvent: {
        accountId: null,
        type: null,
        remoteParentPodcastIndexId: null,
      },
    }
  );
};
