import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => {
  return { Platform: { OS: 'ios' } };
});

const inMemoryStore = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => {
  return {
    default: {
      getItem: vi.fn(async (key: string) => {
        return inMemoryStore.has(key) ? (inMemoryStore.get(key) ?? null) : null;
      }),
      removeItem: vi.fn(async (key: string) => {
        inMemoryStore.delete(key);
      }),
      setItem: vi.fn(async (key: string, value: string) => {
        inMemoryStore.set(key, value);
      }),
    },
  };
});

import {
  DEFAULT_COMPLETED_DOWNLOADS_CHIP,
  readCompletedDownloadsChip,
  writeCompletedDownloadsChip,
} from './downloadsListPrefs';

describe('downloadsListPrefs', () => {
  beforeEach(() => {
    inMemoryStore.clear();
  });

  it('opens on All when nothing has been stored', async () => {
    await expect(readCompletedDownloadsChip()).resolves.toBe(DEFAULT_COMPLETED_DOWNLOADS_CHIP);
  });

  it('remembers Podcasts and Music, and stores All as the default', async () => {
    await writeCompletedDownloadsChip('music');
    await expect(readCompletedDownloadsChip()).resolves.toBe('music');

    await writeCompletedDownloadsChip('podcast');
    await expect(readCompletedDownloadsChip()).resolves.toBe('podcast');

    await writeCompletedDownloadsChip('all');
    await expect(readCompletedDownloadsChip()).resolves.toBe('all');
  });
});
