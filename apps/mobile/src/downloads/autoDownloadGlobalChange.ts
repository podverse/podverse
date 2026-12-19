import { autoDownloadRepository } from '../data/repositories/autoDownloadRepository';
import { runAutoDownloadBackfill } from './autoDownloadEvaluate';
import { syncAutoDownloadRegistrationNow } from './autoDownloadRegistrationSync';

/**
 * After a global write, stamp watermarks for channels whose effective auto download just turned
 * on, then backfill those channels. Registration follows the enabled set.
 */
export const applyAutoDownloadGlobalSideEffects = async (
  previouslyEnabledIds: ReadonlySet<string>
): Promise<void> => {
  const stamped = await autoDownloadRepository.stampEnabledAtForNewlyEnabled(previouslyEnabledIds);
  for (const channelIdText of stamped) {
    await runAutoDownloadBackfill(channelIdText);
  }
  void syncAutoDownloadRegistrationNow();
};

export const previouslyEnabledAutoDownloadIds = async (): Promise<Set<string>> => {
  const enabled = await autoDownloadRepository.listEnabled();
  return new Set(enabled.map((row) => row.channelIdText));
};
