import type { DirectoryFilterEngineConfig } from './config.js';
import { createDisabledDirectoryFilterEngine } from './disabledEngine.js';
import { createMeilisearchDirectoryFilterEngine } from './meilisearchEngine.js';
import type { DirectoryFilterEngine } from './types.js';

let stored: DirectoryFilterEngine | undefined;

export function createDirectoryFilterEngine(
  config: DirectoryFilterEngineConfig
): DirectoryFilterEngine {
  if (!config.enabled) {
    return createDisabledDirectoryFilterEngine(config.mode);
  }
  switch (config.engine) {
    case 'meilisearch':
      return createMeilisearchDirectoryFilterEngine(config);
    default: {
      const unexpected: never = config.engine;
      return unexpected;
    }
  }
}

export function initDirectoryFilterEngine(config: DirectoryFilterEngineConfig): void {
  stored = createDirectoryFilterEngine(config);
}

export function getDirectoryFilterEngine(): DirectoryFilterEngine {
  if (stored === undefined) {
    throw new Error('Directory filter engine is not initialized');
  }
  return stored;
}

export function resetDirectoryFilterEngineForTests(): void {
  stored = undefined;
}
