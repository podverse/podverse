import { getActiveMQArtemisService } from '@workers/factories/activeMQArtemisService.js';
import { getLogger } from '@workers/factories/logger.js';
import { createDailyRotateLogger } from '@workers/lib/winston.js';

import { isPlainObject, sleep } from '@podverse/helpers';
import { createActiveMQShutdown, mqRSSSetupDlqConsumers } from '@podverse/mq';

export const mqRSSRunDlqConsumer = async () => {
  getLogger().info('DLQ consumer process started.');

  const activeMQArtemisService = getActiveMQArtemisService();
  await activeMQArtemisService.initialize();

  const dlqLogger = createDailyRotateLogger('dlq/dlq');

  const loggerFunc = (logMessage: string) => {
    try {
      const logObject: unknown = JSON.parse(logMessage);
      if (
        isPlainObject(logObject) &&
        typeof logObject.level === 'string' &&
        typeof logObject.message === 'string'
      ) {
        dlqLogger.log({
          ...logObject,
          level: logObject.level,
          message: logObject.message,
        });
      } else {
        dlqLogger.info(logMessage);
      }
    } catch {
      dlqLogger.info(logMessage);
    }
  };

  await mqRSSSetupDlqConsumers(activeMQArtemisService, loggerFunc);

  getLogger().info('DLQ consumers are running. Press Ctrl+C to exit.');

  let keepRunning = true;

  const { unregister } = createActiveMQShutdown(activeMQArtemisService, getLogger(), () => {
    keepRunning = false;
  });

  while (keepRunning) {
    await sleep(1000);
  }

  unregister();
};
