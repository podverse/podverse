import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hideErrorLogShareWarning, isErrorLogShareWarningHidden } from './errorLogShareWarning';

const inMemoryStore = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => {
  return {
    default: {
      getItem: vi.fn(async (key: string) => {
        return inMemoryStore.has(key) ? (inMemoryStore.get(key) ?? null) : null;
      }),
      setItem: vi.fn(async (key: string, value: string) => {
        inMemoryStore.set(key, value);
      }),
    },
  };
});

describe('errorLogShareWarning', () => {
  beforeEach(() => {
    inMemoryStore.clear();
    vi.mocked(AsyncStorage.getItem).mockClear();
    vi.mocked(AsyncStorage.setItem).mockClear();
  });

  it('shows the warning when the choice has not been saved', async () => {
    await expect(isErrorLogShareWarningHidden()).resolves.toBe(false);
  });

  it('shows the warning when the store rejects the read', async () => {
    vi.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unavailable'));

    await expect(isErrorLogShareWarningHidden()).resolves.toBe(false);
  });

  it('skips the warning only after the choice is saved as 1', async () => {
    inMemoryStore.set('error_log.share_warning_hidden', 'true');
    await expect(isErrorLogShareWarningHidden()).resolves.toBe(false);

    await hideErrorLogShareWarning();

    expect(inMemoryStore.get('error_log.share_warning_hidden')).toBe('1');
    await expect(isErrorLogShareWarningHidden()).resolves.toBe(true);
  });
});
