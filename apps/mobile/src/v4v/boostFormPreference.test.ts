import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type BoostFormPreferenceStore,
  getRememberedBoostAmount,
  getRememberedBoostSenderName,
  hydrateBoostFormPreferences,
  isBoostFormPreferencesHydrated,
  resetBoostFormPreferenceMemory,
  writeRememberedBoostAmount,
  writeRememberedBoostSenderName,
} from './boostFormPreference';

const asyncStorage = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (key: string): Promise<string | null> => store.get(key) ?? null,
    removeItem: async (key: string): Promise<void> => {
      store.delete(key);
    },
    setItem: async (key: string, value: string): Promise<void> => {
      store.set(key, value);
    },
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => asyncStorage.getItem(key),
    removeItem: (key: string) => asyncStorage.removeItem(key),
    setItem: (key: string, value: string) => asyncStorage.setItem(key, value),
  },
}));

const memoryStore = (
  amountMap: string | null = null,
  name: string | null = null
): BoostFormPreferenceStore & {
  amountRaw: () => string | null;
  nameRaw: () => string | null;
} => {
  let storedAmounts = amountMap;
  let storedName = name;
  return {
    readAmountMap: () => Promise.resolve(storedAmounts),
    writeAmountMap: (value) => {
      storedAmounts = value;
      return Promise.resolve();
    },
    readSenderName: () => Promise.resolve(storedName),
    writeSenderName: (value) => {
      storedName = value;
      return Promise.resolve();
    },
    amountRaw: () => storedAmounts,
    nameRaw: () => storedName,
  };
};

describe('boost form preference', () => {
  beforeEach(() => {
    asyncStorage.store.clear();
    resetBoostFormPreferenceMemory();
  });

  it('hydrates the saved amount and name for the first paint', async () => {
    expect(isBoostFormPreferencesHydrated()).toBe(false);
    await hydrateBoostFormPreferences(
      memoryStore('{"lightning:nwc":"21","lightning:webln":"100"}', 'Ada')
    );
    expect(isBoostFormPreferencesHydrated()).toBe(true);
    expect(getRememberedBoostAmount('lightning', 'nwc')).toBe('21');
    expect(getRememberedBoostAmount('lightning', 'webln')).toBe('100');
    expect(getRememberedBoostSenderName()).toBe('Ada');
  });

  it('starts a method with nothing stored at 1', async () => {
    await hydrateBoostFormPreferences(memoryStore('{"lightning:nwc":"21"}', null));
    expect(getRememberedBoostAmount('lightning', 'webln')).toBe('1');
    expect(getRememberedBoostSenderName()).toBe('');
  });

  it('falls back to 1 when the stored amount is invalid', async () => {
    await hydrateBoostFormPreferences(memoryStore('{"lightning:nwc":"nope"}', null));
    expect(getRememberedBoostAmount('lightning', 'nwc')).toBe('1');
  });

  it('writes one method without changing another', async () => {
    const store = memoryStore('{"lightning:nwc":"21"}', 'Ada');
    await hydrateBoostFormPreferences(store);
    await expect(writeRememberedBoostAmount('lightning', 'webln', '100', store)).resolves.toBe(
      true
    );
    expect(store.amountRaw()).toBe('{"lightning:nwc":"21","lightning:webln":"100"}');
  });

  it('does not overwrite a stored amount with an invalid field', async () => {
    const store = memoryStore('{"lightning:nwc":"21"}', null);
    await hydrateBoostFormPreferences(store);
    await expect(writeRememberedBoostAmount('lightning', 'nwc', '', store)).resolves.toBe(false);
    expect(store.amountRaw()).toBe('{"lightning:nwc":"21"}');
  });

  it('remembers a cleared sender name', async () => {
    const store = memoryStore(null, 'Ada');
    await hydrateBoostFormPreferences(store);
    await expect(writeRememberedBoostSenderName('', store)).resolves.toBe(true);
    expect(store.nameRaw()).toBe('');
  });
});
