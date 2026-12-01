import type {
  DirectoryFilterEngine,
  DirectoryFilterMode,
  DirectoryFilterWriteResult,
} from './types.js';

const skipped = async (): Promise<DirectoryFilterWriteResult> => ({ status: 'skipped' });

export function createDisabledDirectoryFilterEngine(
  mode: Exclude<DirectoryFilterMode, 'engine'>
): DirectoryFilterEngine {
  return {
    enabled: false,
    mode,
    search: async () => ({ status: 'unavailable' }),
    ensureIndex: skipped,
    updateSettings: skipped,
    upsertDocuments: skipped,
    deleteDocuments: skipped,
    waitForTask: skipped,
  };
}

export const disabledDirectoryFilterEngine = createDisabledDirectoryFilterEngine('column');
