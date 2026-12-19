import type { SortPrefScope } from '@podverse/helpers';

import type { CompletedDownloadsChip } from '../downloads/completedDownloadsPage';
import {
  COMPLETED_DOWNLOADS_CHIPS,
  isCompletedDownloadsChip,
} from '../downloads/completedDownloadsPage';
import { readSortPref, writeSortPref } from './sortPrefs';

const DOWNLOADS_LIST_SCOPE: SortPrefScope = { kind: 'list', name: 'library-downloads' };

export const DEFAULT_COMPLETED_DOWNLOADS_CHIP: CompletedDownloadsChip = 'all';

export const readCompletedDownloadsChip = async (): Promise<CompletedDownloadsChip> => {
  const stored = await readSortPref(DOWNLOADS_LIST_SCOPE);
  const medium = stored?.medium;
  if (medium !== undefined && isCompletedDownloadsChip(medium)) {
    return medium;
  }
  return DEFAULT_COMPLETED_DOWNLOADS_CHIP;
};

export const writeCompletedDownloadsChip = async (chip: CompletedDownloadsChip): Promise<void> => {
  await writeSortPref(DOWNLOADS_LIST_SCOPE, {
    medium: chip === DEFAULT_COMPLETED_DOWNLOADS_CHIP ? undefined : chip,
  });
};

export { COMPLETED_DOWNLOADS_CHIPS };
