import { afterEach, describe, expect, it, vi } from 'vitest';

import { LOCAL_STORAGE } from '../../constants/localStorage';
import {
  readBoostPaymentMethodPreferences,
  subscribeBoostPaymentMethodPreferences,
  writePreferredBoostPaymentMethod,
} from './boostPaymentMethodPreference';

const PREFERENCE_KEY = 'podverse.boost.payment_method_by_rail';

type MemoryStorage = {
  failWrites: (message: string) => void;
  set: (key: string, value: string) => void;
};

const installMemoryStorage = (): MemoryStorage => {
  const entries = new Map<string, string>();
  let writeError: string | null = null;
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (writeError !== null) {
        throw new Error(writeError);
      }
      entries.set(key, value);
    },
  };
  vi.stubGlobal('localStorage', storage);
  return {
    failWrites: (message: string) => {
      writeError = message;
    },
    set: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
};

describe('boostPaymentMethodPreference', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns an empty preference when nothing is stored', () => {
    installMemoryStorage();
    expect(readBoostPaymentMethodPreferences()).toEqual({});
  });

  it('returns an empty preference when the stored value is not a preference object', () => {
    const rawValues = ['[]', 'nope', '{"__proto__":"x"}'];
    for (const raw of rawValues) {
      const memory = installMemoryStorage();
      memory.set(PREFERENCE_KEY, raw);
      expect(readBoostPaymentMethodPreferences()).toEqual({});
    }
  });

  it('saves the chosen method for a rail and reads it back', () => {
    installMemoryStorage();
    expect(writePreferredBoostPaymentMethod('lightning', 'nwc')).toEqual({
      prefs: { lightning: 'nwc' },
      saved: true,
    });
    expect(readBoostPaymentMethodPreferences()).toEqual({ lightning: 'nwc' });
  });

  it('replaces the method for a rail and does not keep the previous method as its own key', () => {
    installMemoryStorage();
    writePreferredBoostPaymentMethod('lightning', 'nwc');
    const result = writePreferredBoostPaymentMethod('lightning', 'webln');
    expect(result).toEqual({ prefs: { lightning: 'webln' }, saved: true });
    expect(Object.keys(result.prefs)).not.toContain('nwc');
    expect(readBoostPaymentMethodPreferences()).toEqual({ lightning: 'webln' });
  });

  it('keeps the previous preferences when the browser refuses the write', () => {
    const memory = installMemoryStorage();
    writePreferredBoostPaymentMethod('lightning', 'nwc');
    const hiddenDetail = 'quota exceeded: hidden-detail';
    memory.failWrites(hiddenDetail);
    const failed = writePreferredBoostPaymentMethod('lightning', 'webln');
    expect(failed.saved).toBe(false);
    expect(failed.prefs).toEqual({ lightning: 'nwc' });
    expect(JSON.stringify(failed)).not.toContain(hiddenDetail);
    expect(readBoostPaymentMethodPreferences()).toEqual({ lightning: 'nwc' });
  });

  it('does not read or write when the preference string is absent from storage keys', () => {
    const memory = installMemoryStorage();
    memory.set(PREFERENCE_KEY, '{"lightning":"nwc"}');
    const original = LOCAL_STORAGE.BOOST_PAYMENT_METHOD_BY_RAIL_KEY;
    LOCAL_STORAGE.BOOST_PAYMENT_METHOD_BY_RAIL_KEY = 'podverse.boost.payment_method_by_rail.absent';
    try {
      expect(readBoostPaymentMethodPreferences()).toEqual({});
      expect(writePreferredBoostPaymentMethod('lightning', 'webln')).toEqual({
        prefs: {},
        saved: false,
      });
    } finally {
      LOCAL_STORAGE.BOOST_PAYMENT_METHOD_BY_RAIL_KEY = original;
    }
  });

  it('keeps one snapshot until the stored value changes and tells a subscriber', () => {
    installMemoryStorage();
    let notifications = 0;
    const unsubscribe = subscribeBoostPaymentMethodPreferences(() => {
      notifications += 1;
    });
    const first = readBoostPaymentMethodPreferences();
    expect(first).toEqual({});
    expect(readBoostPaymentMethodPreferences()).toBe(first);

    const saved = writePreferredBoostPaymentMethod('lightning', 'nwc');
    expect(saved.saved).toBe(true);
    expect(saved.prefs).toEqual({ lightning: 'nwc' });
    expect(readBoostPaymentMethodPreferences()).toBe(saved.prefs);
    expect(notifications).toBe(1);
    unsubscribe();
  });
});
