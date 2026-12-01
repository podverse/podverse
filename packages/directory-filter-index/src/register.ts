import type { DirectoryFilterEngine } from '@podverse/directory-filter-engine';
import { setDirectoryFilterIndexBridge } from '@podverse/orm';

import { applyDirectoryFilterNotesWithEngine } from './apply.js';

export function registerDirectoryFilterIndexBridge(engine: DirectoryFilterEngine): void {
  setDirectoryFilterIndexBridge({
    enabled: () => engine.enabled,
    apply: (notes) => applyDirectoryFilterNotesWithEngine(engine, notes),
  });
}
