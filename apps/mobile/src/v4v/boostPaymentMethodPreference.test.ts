import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  boostPaymentMethodPreferencesFromRaw,
  type BoostPaymentMethodPreferenceStore,
  clearBoostPaymentMethodPreference,
  forgetBoostPaymentMethodPreferences,
  getBoostPaymentMethodPreferences,
  hydrateBoostPaymentMethodPreferences,
  isBoostPaymentMethodPreferencesHydrated,
  readBoostPaymentMethodPreferences,
  resetBoostPaymentMethodPreferenceMemory,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from './boostPaymentMethodPreference';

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
  initial: string | null = null
): BoostPaymentMethodPreferenceStore & {
  raw: () => string | null;
} => {
  let stored = initial;
  return {
    read: () => Promise.resolve(stored),
    write: (value) => {
      stored = value;
      return Promise.resolve();
    },
    raw: () => stored,
  };
};

describe('boost payment method preference', () => {
  beforeEach(() => {
    asyncStorage.store.clear();
    resetBoostPaymentMethodPreferenceMemory();
  });

  it.each([null, '[]', 'nope', '{"__proto__":"x"}'])('reads %j as an empty map', (raw) => {
    expect(boostPaymentMethodPreferencesFromRaw(raw)).toEqual({});
  });

  it('saves the lightning method and reads the same map back', async () => {
    const store = memoryStore();
    await expect(writePreferredBoostPaymentMethod('lightning', 'nwc', store)).resolves.toEqual({
      prefs: { lightning: 'nwc' },
      saved: true,
    });
    expect(boostPaymentMethodPreferencesFromRaw(store.raw())).toEqual({ lightning: 'nwc' });
  });

  it('replaces the method saved for a rail', async () => {
    const store = memoryStore();
    await writePreferredBoostPaymentMethod('lightning', 'nwc', store);
    await expect(writePreferredBoostPaymentMethod('lightning', 'webln', store)).resolves.toEqual({
      prefs: { lightning: 'webln' },
      saved: true,
    });
  });

  it('keeps the previous map when the write fails', async () => {
    const store: BoostPaymentMethodPreferenceStore = {
      read: () => Promise.resolve(JSON.stringify({ lightning: 'nwc' })),
      write: () => Promise.reject(new Error('disk')),
    };
    await expect(writePreferredBoostPaymentMethod('lightning', 'webln', store)).resolves.toEqual({
      prefs: { lightning: 'nwc' },
      saved: false,
    });
  });

  it('returns an empty map when the read fails', async () => {
    const store: BoostPaymentMethodPreferenceStore = {
      read: () => Promise.reject(new Error('disk')),
      write: () => Promise.resolve(),
    };
    await expect(readBoostPaymentMethodPreferences(store)).resolves.toEqual({});
  });

  it('publishes one snapshot subscribers can read', async () => {
    expect(isBoostPaymentMethodPreferencesHydrated()).toBe(false);
    let notifications = 0;
    const unsubscribe = subscribeBoostPaymentMethodPreferences(() => {
      notifications += 1;
    });

    await hydrateBoostPaymentMethodPreferences(memoryStore(JSON.stringify({ lightning: 'nwc' })));

    const snapshot = getBoostPaymentMethodPreferences();
    expect(snapshot).toEqual({ lightning: 'nwc' });
    expect(getBoostPaymentMethodPreferences()).toBe(snapshot);
    expect(notifications).toBe(1);
    unsubscribe();
  });

  it('drops a read that finishes after the remembered method is cleared', async () => {
    let release: (value: string | null) => void = () => undefined;
    const pending = hydrateBoostPaymentMethodPreferences({
      read: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
      write: () => Promise.resolve(),
    });
    forgetBoostPaymentMethodPreferences();
    release(JSON.stringify({ lightning: 'nwc' }));
    await pending;

    expect(getBoostPaymentMethodPreferences()).toEqual({});
    expect(isBoostPaymentMethodPreferencesHydrated()).toBe(true);
  });

  it('leaves the screen snapshot alone when a caller passes its own store', async () => {
    await hydrateBoostPaymentMethodPreferences(memoryStore(JSON.stringify({ lightning: 'nwc' })));
    const snapshot = getBoostPaymentMethodPreferences();

    await writePreferredBoostPaymentMethod('lightning', 'webln', memoryStore());

    expect(getBoostPaymentMethodPreferences()).toBe(snapshot);
  });

  it('replaces the screen snapshot when the device save succeeds', async () => {
    asyncStorage.store.set('boost.payment_method_by_rail', '{"lightning":"nwc"}');
    await hydrateBoostPaymentMethodPreferences();

    const saved = await writePreferredBoostPaymentMethod('lightning', 'webln');

    expect(saved).toEqual({ prefs: { lightning: 'webln' }, saved: true });
    expect(getBoostPaymentMethodPreferences()).toBe(saved.prefs);
    await expect(readBoostPaymentMethodPreferences()).resolves.toEqual({ lightning: 'webln' });
  });

  it('reads the device value back when clearing it fails', async () => {
    asyncStorage.store.set('boost.payment_method_by_rail', '{"lightning":"nwc"}');
    await hydrateBoostPaymentMethodPreferences();
    const removeItem = asyncStorage.removeItem;
    asyncStorage.removeItem = () => Promise.reject(new Error('disk'));
    try {
      await expect(clearBoostPaymentMethodPreference()).rejects.toThrow('disk');
      expect(getBoostPaymentMethodPreferences()).toEqual({ lightning: 'nwc' });
    } finally {
      asyncStorage.removeItem = removeItem;
    }
  });
});
