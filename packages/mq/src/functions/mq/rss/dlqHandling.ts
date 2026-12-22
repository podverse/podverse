import type { EventContext, Receiver } from 'rhea';

import { unknownErrorMessage, unknownErrorStack } from '../../../lib/unknownError.js';
import type {
  ActiveMQArtemisService,
  MQQueueName,
} from '../../../services/activeMQArtemis/index.js';

export type DQLMessageLogger = (logMessage: string) => void;

const processDlqMessage = (
  context: EventContext,
  queue: string,
  logger: DQLMessageLogger,
  receiver: Receiver
) => {
  try {
    const bodyRaw = context.message?.body;
    const bodyStr = typeof bodyRaw === 'string' ? bodyRaw : (bodyRaw?.toString?.() ?? '');
    const appProps = context.message?.application_properties || {};
    const annotations = context.message?.message_annotations || {};

    const failureReason =
      appProps['_AMQ_DLQ_DELIVERY_FAILURE_CAUSE'] ||
      appProps['x-opt-delivery-failure-cause'] ||
      annotations['x-opt-delivery-failure-cause'] ||
      annotations['_AMQ_DLQ_DELIVERY_FAILURE_CAUSE'] ||
      'Unknown reason';

    const logObject = {
      level: 'info',
      message: 'Processed DLQ message',
      timestamp: new Date().toISOString(),
      queue,
      body: bodyStr ? safeJson(bodyStr) : null,
      failureReason: String(failureReason),
      appProps,
      annotations,
    };

    logger(JSON.stringify(logObject));
    context.delivery?.accept();
    receiver.add_credit(1);
  } catch (error) {
    const errorObject = {
      level: 'error',
      message: 'Error processing DLQ message',
      timestamp: new Date().toISOString(),
      error: unknownErrorMessage(error),
      stack: unknownErrorStack(error),
      queue,
    };
    logger(JSON.stringify(errorObject));
    context.delivery?.reject({
      condition: 'dlq-processing-error',
      description: unknownErrorMessage(error),
    });
    receiver.add_credit(1);
  }
};

function safeJson(s: string): unknown {
  try {
    const parsed: unknown = JSON.parse(s);
    return parsed;
  } catch {
    return s;
  }
}

export const mqRSSSetupDlqConsumers = async (
  artemisService: ActiveMQArtemisService,
  logger: DQLMessageLogger
) => {
  const dlqQueues: MQQueueName[] = [
    'DLQ.rss-normal',
    'DLQ.rss-on-demand',
    'DLQ.rss-live',
    'DLQ.add-by-rss-on-demand',
    'DLQ.add-by-rss-background',
    'DLQ.image-shrinking-hints',
  ];

  for (let i = 0; i < 10; i++) {
    await artemisService.sendSampleToDLQ(
      'rss-normal',
      { url: 'https://example.com/feed.xml', podcast_index_id: 123 },
      'Manual DLQ seed for verification'
    );
    await artemisService.sendSampleToDLQ(
      'rss-on-demand',
      { url: 'https://example.com/feed.xml', podcast_index_id: 123 },
      'Manual DLQ seed for verification'
    );
    await artemisService.sendSampleToDLQ(
      'rss-live',
      { url: 'https://example.com/feed.xml', podcast_index_id: 123 },
      'Manual DLQ seed for verification'
    );
    await artemisService.sendSampleToDLQ(
      'add-by-rss-on-demand',
      { feedUrl: 'https://example.com/feed.xml', requestId: '123' },
      'Manual DLQ seed for verification'
    );
    await artemisService.sendSampleToDLQ(
      'add-by-rss-background',
      { feedUrl: 'https://example.com/feed.xml', requestId: '123' },
      'Manual DLQ seed for verification'
    );
    await artemisService.sendSampleToDLQ(
      'image-shrinking-hints',
      {
        url: 'https://example.com/image.png',
        entityType: 'channel',
        hintCreatedAt: new Date().toISOString(),
      },
      'Manual DLQ seed for verification'
    );
  }

  for (const q of dlqQueues) {
    await artemisService.consumeMessages(q, (context: EventContext, receiver: Receiver) => {
      processDlqMessage(context, q, logger, receiver);
    });
  }
};
