import type {
  ActiveMQArtemisService,
  ConsumeMessagesOptions,
  MQQueueName,
} from '@queue/services/activeMQArtemis/index.js';

import { hasImageHints, MQ_IMAGE_SHRINK_HINTS_CONFIG, MQ_QUEUES } from '@podverse/helpers';
import { parseRSSFeedAndSaveToDatabase } from '@podverse/parser';

import { unknownErrorMessage } from '../../../lib/unknownError.js';
import { isMQFeedMessage } from '../../../types/mqGuards.js';
import { mqRSSAdd } from './add.js';
import { mqImageShrinkHintAdd } from './addImageHint.js';

export const mqRSSRunParser = async (
  activeMQArtemisService: ActiveMQArtemisService,
  queueName: MQQueueName,
  consumeOptions: ConsumeMessagesOptions = {}
) => {
  await activeMQArtemisService.initialize();

  await activeMQArtemisService.consumeMessages(
    queueName,
    async (context, receiver) => {
      try {
        const bodyRaw = context.message?.body;
        const bodyStr = typeof bodyRaw === 'string' ? bodyRaw : '';
        const receivedMessage: unknown = JSON.parse(bodyStr);
        if (!isMQFeedMessage(receivedMessage)) {
          throw new Error(
            `mqRSSRunParser: url or podcast_index_id not found in message ${bodyStr}`
          );
        }

        const url = typeof receivedMessage.url === 'string' ? receivedMessage.url : '';
        const podcastIndexId =
          typeof receivedMessage.podcast_index_id === 'number'
            ? receivedMessage.podcast_index_id
            : 0;
        if (url || podcastIndexId) {
          const result = await parseRSSFeedAndSaveToDatabase(
            url,
            podcastIndexId,
            receivedMessage.options
          );

          if (
            result &&
            Array.isArray(result.remoteItemsToParse) &&
            result.remoteItemsToParse.length > 0
          ) {
            const mqConfig = MQ_QUEUES['rss-slow'];
            for (const item of result.remoteItemsToParse) {
              try {
                await mqRSSAdd(
                  activeMQArtemisService,
                  {
                    queueName: mqConfig.queueName,
                    dedupeCacheTimeMS: mqConfig.dedupeCacheTimeMS,
                    priority: mqConfig.priority,
                    closeAfterSend: false,
                    feedUrl: item.url,
                    podcast_index_id: item.podcast_index_id,
                  },
                  item.options
                );
              } catch (err) {
                console.error('Error enqueueing remote item', err);
              }
            }
          }

          if (hasImageHints(result) && result.imageHints.length > 0) {
            for (const hint of result.imageHints) {
              if (!hint) {
                continue;
              }
              try {
                await mqImageShrinkHintAdd(
                  activeMQArtemisService,
                  {
                    ...MQ_IMAGE_SHRINK_HINTS_CONFIG,
                    closeAfterSend: false,
                  },
                  hint
                );
              } catch (err) {
                console.error('Error enqueueing image shrink hint', err);
              }
            }
          }
          context.delivery?.accept();
          receiver.add_credit(1);
        } else {
          throw new Error(
            `mqRSSRunParser: url or podcast_index_id not found in message ${bodyStr}`
          );
        }
      } catch (error) {
        console.error('Error processing message', error);
        context.delivery?.reject({
          condition: 'podverse:processing-error',
          description: unknownErrorMessage(error),
        });
        receiver.add_credit(1);
      }
    },
    consumeOptions
  );
};
