import { describe, expect, it } from 'vitest';

import {
  boostPaymentMethodPreferencesFromRaw,
  type BoostPaymentMethodPreferenceStore,
  readBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from './boostPaymentMethodPreference';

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
});
