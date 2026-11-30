import type { CommandLineArgs } from '@workers/commands/index.js';
import { getLoggerService } from '@workers/factories/loggerService.js';

import { ChannelImageService, ItemImageService } from '@podverse/orm';

export const imageShrinkPruneStaleResized = async (_args: CommandLineArgs) => {
  const logger = getLoggerService();
  logger.info('imageShrinkPruneStaleResized: starting');
  const channelDeleted = await new ChannelImageService().deleteResizedRowsWithoutCurrentSource();
  const itemDeleted = await new ItemImageService().deleteResizedRowsWithoutCurrentSource();
  logger.info('imageShrinkPruneStaleResized: completed', { channelDeleted, itemDeleted });
};
