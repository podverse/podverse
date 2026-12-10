import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readRecommendationChip, writeRecommendationChip } from './recommendationsListPrefs';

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

describe('recommendationsListPrefs', () => {
  beforeEach(() => {
    inMemoryStore.clear();
  });

  it('opens on podcasts when nothing has been chosen', async () => {
    await expect(readRecommendationChip()).resolves.toBe('podcasts');
  });

  it('remembers a chip other than podcasts, and drops the token when podcasts is chosen', async () => {
    await writeRecommendationChip('albums');
    await expect(readRecommendationChip()).resolves.toBe('albums');

    await writeRecommendationChip('podcasts');
    await expect(readRecommendationChip()).resolves.toBe('podcasts');
  });
});
