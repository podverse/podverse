import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NwcDisplayCache, NwcKeychainAccessibility, NwcSecureStorage } from './nwcSecretStore';
import {
  clearNwcDeviceConnection,
  createNwcDeviceStore,
  dropLegacyAlbyWalletSecrets,
  NWC_CONNECTION_KEY,
  NWC_DISPLAY_KEY,
  NWC_INSTALL_MARKER_KEY,
  NWC_PENDING_KEY,
  wipeWalletOnFreshInstall,
} from './nwcSecretStore';

const asyncStorage = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => asyncStorage.get(key) ?? null),
    removeItem: vi.fn(async (key: string) => {
      asyncStorage.delete(key);
    }),
    setItem: vi.fn(async (key: string, value: string) => {
      asyncStorage.set(key, value);
    }),
  },
}));

vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  WHEN_UNLOCKED: 2,
  deleteItemAsync: vi.fn(),
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
}));

const SECRET = 'a'.repeat(64);
const WALLET_PUBKEY = 'b'.repeat(64);
const APP_PUBKEY = 'c'.repeat(64);
const STATE = 'd'.repeat(64);
const RELAY = 'wss://relay.example.com/';
const ACCOUNT_ID = 'accountA1';

const CONNECTION = {
  walletPubkey: WALLET_PUBKEY,
  secret: SECRET,
  relays: [RELAY],
  lud16: null,
  accountIdText: ACCOUNT_ID,
};
const PENDING = {
  appSecret: SECRET,
  appPubkey: APP_PUBKEY,
  state: STATE,
  relayUrls: [RELAY],
  startedAtMs: 1_700_000_000_000,
  accountIdText: ACCOUNT_ID,
};
const DISPLAY: NwcDisplayCache = {
  balanceSats: 2100,
  address: 'listener@example.com',
  capabilities: ['keysend'],
};

const DEFAULT_CLASS: NwcKeychainAccessibility = 'after_first_unlock_this_device_only';

/** Keychain entries are found only under the class they were written with, as on iOS. */
const createMemorySecureStorage = () => {
  const entries = new Map<string, string>();
  const entryKey = (key: string, accessibility: NwcKeychainAccessibility) =>
    `${accessibility}|${key}`;
  const failures = { get: false, set: false };

  const storage: NwcSecureStorage = {
    getItem: async (key) => {
      if (failures.get) {
        throw new Error('keychain locked');
      }
      return entries.get(entryKey(key, DEFAULT_CLASS)) ?? null;
    },
    setItem: async (key, value) => {
      if (failures.set) {
        throw new Error(`could not write ${value}`);
      }
      entries.set(entryKey(key, DEFAULT_CLASS), value);
    },
    deleteItem: async (key, accessibility) => {
      entries.delete(entryKey(key, accessibility));
    },
  };

  return {
    failures,
    storage,
    has: (key: string, accessibility: NwcKeychainAccessibility = DEFAULT_CLASS) =>
      entries.has(entryKey(key, accessibility)),
    seed: (key: string, value: string, accessibility: NwcKeychainAccessibility = DEFAULT_CLASS) => {
      entries.set(entryKey(key, accessibility), value);
    },
  };
};

describe('nwcSecretStore', () => {
  beforeEach(() => {
    asyncStorage.clear();
  });

  it('round-trips the connection, the pending approval, and the display cache', async () => {
    const memory = createMemorySecureStorage();
    const store = createNwcDeviceStore(memory.storage);

    await expect(store.readConnection()).resolves.toEqual({ status: 'absent' });
    await expect(store.readPending()).resolves.toBeNull();
    await expect(store.readDisplay()).resolves.toBeNull();

    await store.writeConnection(CONNECTION);
    await store.writePending(PENDING);
    await store.writeDisplay(DISPLAY);

    await expect(store.readConnection()).resolves.toEqual({
      status: 'saved',
      connection: CONNECTION,
    });
    await expect(store.readPending()).resolves.toEqual(PENDING);
    await expect(store.readDisplay()).resolves.toEqual(DISPLAY);

    await store.deletePending();
    await expect(store.readPending()).resolves.toBeNull();
  });

  it('throws a fixed message without the secret when the write fails', async () => {
    const memory = createMemorySecureStorage();
    memory.failures.set = true;
    const store = createNwcDeviceStore(memory.storage);

    const error = await store.writeConnection(CONNECTION).then(
      () => null,
      (caught: unknown) => caught
    );

    expect(error).toBeInstanceOf(Error);
    expect(error instanceof Error ? error.message : '').toBe(
      'Failed to save the wallet connection'
    );
    expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(SECRET);
  });

  it('reads a store that throws as credential_unreadable and keeps the entry', async () => {
    const memory = createMemorySecureStorage();
    memory.seed(NWC_CONNECTION_KEY, JSON.stringify(CONNECTION));
    memory.failures.get = true;

    await expect(createNwcDeviceStore(memory.storage).readConnection()).resolves.toEqual({
      status: 'credential_unreadable',
    });
    expect(memory.has(NWC_CONNECTION_KEY)).toBe(true);
  });

  it('deletes a stored connection or approval that has no account and reads it as absent', async () => {
    const memory = createMemorySecureStorage();
    memory.seed(
      NWC_CONNECTION_KEY,
      JSON.stringify({
        walletPubkey: WALLET_PUBKEY,
        secret: SECRET,
        relays: [RELAY],
        lud16: null,
      })
    );
    memory.seed(
      NWC_PENDING_KEY,
      JSON.stringify({
        appSecret: SECRET,
        appPubkey: APP_PUBKEY,
        state: STATE,
        relayUrls: [RELAY],
        startedAtMs: 1_700_000_000_000,
      })
    );
    const store = createNwcDeviceStore(memory.storage);

    await expect(store.readConnection()).resolves.toEqual({ status: 'absent' });
    await expect(store.readPending()).resolves.toBeNull();
    expect(memory.has(NWC_CONNECTION_KEY)).toBe(false);
    expect(memory.has(NWC_PENDING_KEY)).toBe(false);
  });

  it('refuses to write a connection that has no account and stores nothing', async () => {
    const memory = createMemorySecureStorage();
    const store = createNwcDeviceStore(memory.storage);

    await expect(
      store.writeConnection({
        walletPubkey: WALLET_PUBKEY,
        secret: SECRET,
        relays: [RELAY],
        lud16: null,
      })
    ).rejects.toThrow('Refused to save an invalid wallet connection record');
    expect(memory.has(NWC_CONNECTION_KEY)).toBe(false);
  });

  it('deletes a stored connection with an extra max_amount field and reads it as absent', async () => {
    const memory = createMemorySecureStorage();
    memory.seed(NWC_CONNECTION_KEY, JSON.stringify({ ...CONNECTION, max_amount: 1000 }));

    await expect(createNwcDeviceStore(memory.storage).readConnection()).resolves.toEqual({
      status: 'absent',
    });
    expect(memory.has(NWC_CONNECTION_KEY)).toBe(false);
  });

  it('clears the connection and the remembered payment method but not the sender name or amounts', async () => {
    const memory = createMemorySecureStorage();
    const store = createNwcDeviceStore(memory.storage);
    await store.writeConnection(CONNECTION);
    await store.writePending(PENDING);
    await store.writeDisplay(DISPLAY);
    asyncStorage.set('boost.payment_method_by_rail', '{"lightning":"nwc"}');
    asyncStorage.set('boost.sender_name', 'Ada');
    asyncStorage.set('boost.amount_by_method', '{"lightning:nwc":"21"}');

    await clearNwcDeviceConnection(memory.storage);

    await expect(store.readConnection()).resolves.toEqual({ status: 'absent' });
    await expect(store.readPending()).resolves.toBeNull();
    await expect(store.readDisplay()).resolves.toBeNull();
    expect(asyncStorage.has('boost.payment_method_by_rail')).toBe(false);
    expect(asyncStorage.get('boost.sender_name')).toBe('Ada');
    expect(asyncStorage.get('boost.amount_by_method')).toBe('{"lightning:nwc":"21"}');

    await expect(clearNwcDeviceConnection(memory.storage)).resolves.toBeUndefined();
  });

  it('still attempts every delete and warns a fixed string when one fails', async () => {
    const memory = createMemorySecureStorage();
    memory.seed(NWC_PENDING_KEY, JSON.stringify(PENDING));
    memory.seed(NWC_DISPLAY_KEY, JSON.stringify(DISPLAY));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failingConnectionDelete: NwcSecureStorage = {
      ...memory.storage,
      deleteItem: async (key, accessibility) => {
        if (key === NWC_CONNECTION_KEY) {
          throw new Error('delete failed');
        }
        await memory.storage.deleteItem(key, accessibility);
      },
    };

    await expect(clearNwcDeviceConnection(failingConnectionDelete)).resolves.toBeUndefined();

    expect(memory.has(NWC_PENDING_KEY)).toBe(false);
    expect(memory.has(NWC_DISPLAY_KEY)).toBe(false);
    expect(warn).toHaveBeenCalledWith('Failed to clear the wallet connection during session reset');
    warn.mockRestore();
  });

  it('drops Alby wallet entries an earlier build stored under WHEN_UNLOCKED', async () => {
    const memory = createMemorySecureStorage();
    memory.seed('v4v.alby.tokens', '{"accessToken":"old"}', 'when_unlocked');
    memory.seed('v4v.alby.display', '{}', 'when_unlocked');

    await dropLegacyAlbyWalletSecrets(memory.storage);

    expect(memory.has('v4v.alby.tokens', 'when_unlocked')).toBe(false);
    expect(memory.has('v4v.alby.display', 'when_unlocked')).toBe(false);
    await expect(dropLegacyAlbyWalletSecrets(memory.storage)).resolves.toBeUndefined();
  });

  const seedWalletKeys = (memory: ReturnType<typeof createMemorySecureStorage>) => {
    memory.seed(NWC_CONNECTION_KEY, JSON.stringify(CONNECTION));
    memory.seed(NWC_PENDING_KEY, JSON.stringify(PENDING));
    memory.seed(NWC_DISPLAY_KEY, JSON.stringify(DISPLAY));
  };

  it('deletes the wallet keys and writes the install marker when the marker is missing', async () => {
    const memory = createMemorySecureStorage();
    seedWalletKeys(memory);

    await wipeWalletOnFreshInstall(memory.storage);

    expect(memory.has(NWC_CONNECTION_KEY)).toBe(false);
    expect(memory.has(NWC_PENDING_KEY)).toBe(false);
    expect(memory.has(NWC_DISPLAY_KEY)).toBe(false);
    expect(asyncStorage.get(NWC_INSTALL_MARKER_KEY)).toBe('1');
  });

  it('leaves the wallet keys in place when the install marker is present', async () => {
    const memory = createMemorySecureStorage();
    seedWalletKeys(memory);
    asyncStorage.set(NWC_INSTALL_MARKER_KEY, '1');
    vi.mocked(AsyncStorage.setItem).mockClear();

    await wipeWalletOnFreshInstall(memory.storage);

    expect(memory.has(NWC_CONNECTION_KEY)).toBe(true);
    expect(memory.has(NWC_PENDING_KEY)).toBe(true);
    expect(memory.has(NWC_DISPLAY_KEY)).toBe(true);
    expect(vi.mocked(AsyncStorage.setItem)).not.toHaveBeenCalled();
  });

  it('leaves the wallet keys and writes no marker when the marker read throws', async () => {
    const memory = createMemorySecureStorage();
    seedWalletKeys(memory);
    vi.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unavailable'));
    vi.mocked(AsyncStorage.setItem).mockClear();

    await expect(wipeWalletOnFreshInstall(memory.storage)).resolves.toBeUndefined();

    expect(memory.has(NWC_CONNECTION_KEY)).toBe(true);
    expect(memory.has(NWC_PENDING_KEY)).toBe(true);
    expect(memory.has(NWC_DISPLAY_KEY)).toBe(true);
    expect(asyncStorage.has(NWC_INSTALL_MARKER_KEY)).toBe(false);
    expect(vi.mocked(AsyncStorage.setItem)).not.toHaveBeenCalled();
  });

  it('leaves the install marker unwritten when a wallet key delete fails', async () => {
    const memory = createMemorySecureStorage();
    seedWalletKeys(memory);
    const failingConnectionDelete: NwcSecureStorage = {
      ...memory.storage,
      deleteItem: async (key, accessibility) => {
        if (key === NWC_CONNECTION_KEY) {
          throw new Error('delete failed');
        }
        await memory.storage.deleteItem(key, accessibility);
      },
    };

    await expect(wipeWalletOnFreshInstall(failingConnectionDelete)).resolves.toBeUndefined();

    expect(memory.has(NWC_CONNECTION_KEY)).toBe(true);
    expect(memory.has(NWC_PENDING_KEY)).toBe(false);
    expect(memory.has(NWC_DISPLAY_KEY)).toBe(false);
    expect(asyncStorage.has(NWC_INSTALL_MARKER_KEY)).toBe(false);
  });
});
