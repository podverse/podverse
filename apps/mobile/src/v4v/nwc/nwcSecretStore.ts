/**
 * The Nostr Wallet Connect connection kept on this phone: the saved connection, an approval that
 * has not come back yet, and a display cache with no secret. The secret lives only in Secure Store
 * on this device. It is never sent to the Podverse API and never logged. Errors this module throws
 * carry fixed messages, never a stored value.
 *
 * The connection and the pending approval each name the account `id_text` that stored them. A
 * record without that id is deleted on read.
 *
 * App storage holds an install marker. The keychain can outlive the app, so a missing marker
 * means the wallet keys are deleted.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import type {
  NwcPendingRecord,
  NwcStoredConnection as SavedWalletConnection,
} from '@podverse/v4v-btc-ln';

import { clearBoostPaymentMethodPreference } from '../boostPaymentMethodPreference';

export const NWC_CONNECTION_KEY = 'v4v.nwc.connection';
export const NWC_PENDING_KEY = 'v4v.nwc.pending';
export const NWC_DISPLAY_KEY = 'v4v.nwc.display';

/** Written in app storage once this install has been seen. Absent when that storage is new. */
export const NWC_INSTALL_MARKER_KEY = 'v4v.nwc.install';

const NWC_INSTALL_MARKER_VALUE = '1';

const NWC_WALLET_KEYS = [NWC_CONNECTION_KEY, NWC_PENDING_KEY, NWC_DISPLAY_KEY] as const;

const LEGACY_ALBY_WALLET_KEYS = [
  'v4v.alby.tokens',
  'v4v.alby.display',
  'v4v.alby.oauth_pending',
] as const;

const CLEAR_FAILED_MESSAGE = 'Failed to clear the wallet connection during session reset';
const WRITE_FAILED_MESSAGE = 'Failed to save the wallet connection';
const INVALID_RECORD_MESSAGE = 'Refused to save an invalid wallet connection record';

/** Account `id_text`: 7–15 letters and digits. */
const ACCOUNT_ID_TEXT_PATTERN = /^[A-Za-z0-9]{7,15}$/;

export type NwcStoredConnection = SavedWalletConnection & { accountIdText: string };

export type NwcPendingApproval = {
  appSecret: string;
  appPubkey: string;
  state: string;
  relayUrls: string[];
  startedAtMs: number;
  accountIdText: string;
};

export type NwcDisplayCapability = 'invoice' | 'keysend';

export type NwcDisplayCache = {
  balanceSats: number | null;
  address: string | null;
  capabilities: NwcDisplayCapability[];
};

/** `credential_unreadable` means the store threw. It is not a signed-out or absent connection. */
export type NwcConnectionRead =
  | { status: 'absent' }
  | { status: 'saved'; connection: NwcStoredConnection }
  | { status: 'credential_unreadable' };

/**
 * `when_unlocked` is only for deleting entries an earlier build wrote with that class. Everything
 * this module stores uses `after_first_unlock_this_device_only`.
 */
export type NwcKeychainAccessibility = 'after_first_unlock_this_device_only' | 'when_unlocked';

export type NwcSecureStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string, accessibility: NwcKeychainAccessibility) => Promise<void>;
};

export type NwcDeviceStore = {
  readConnection: () => Promise<NwcConnectionRead>;
  writeConnection: (connection: SavedWalletConnection) => Promise<void>;
  readPending: () => Promise<NwcPendingApproval | null>;
  writePending: (pending: NwcPendingRecord) => Promise<void>;
  deletePending: () => Promise<void>;
  readDisplay: () => Promise<NwcDisplayCache | null>;
  writeDisplay: (display: NwcDisplayCache) => Promise<void>;
  clear: () => Promise<void>;
};

const HEX_64_PATTERN = /^[0-9a-f]{64}$/;
const RELAY_URL_PATTERN = /^wss?:\/\/\S+$/;

const CONNECTION_FIELDS = ['walletPubkey', 'secret', 'relays', 'lud16', 'accountIdText'] as const;
const PENDING_FIELDS = [
  'appSecret',
  'appPubkey',
  'state',
  'relayUrls',
  'startedAtMs',
  'accountIdText',
] as const;
const DISPLAY_FIELDS = ['balanceSats', 'address', 'capabilities'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasExactly = (value: Record<string, unknown>, fields: readonly string[]): boolean => {
  const keys = Object.keys(value);
  return keys.length === fields.length && fields.every((field) => Object.hasOwn(value, field));
};

const isHex64 = (value: unknown): value is string =>
  typeof value === 'string' && HEX_64_PATTERN.test(value);

const isAccountIdText = (value: unknown): value is string =>
  typeof value === 'string' && ACCOUNT_ID_TEXT_PATTERN.test(value);

const isRelayUrlList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((relay) => typeof relay === 'string' && RELAY_URL_PATTERN.test(relay));

const isStringOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

const isDisplayCapability = (value: unknown): value is NwcDisplayCapability =>
  value === 'invoice' || value === 'keysend';

export const isNwcStoredConnection = (value: unknown): value is NwcStoredConnection =>
  isRecord(value) &&
  hasExactly(value, CONNECTION_FIELDS) &&
  isHex64(value.walletPubkey) &&
  isHex64(value.secret) &&
  isRelayUrlList(value.relays) &&
  isStringOrNull(value.lud16) &&
  isAccountIdText(value.accountIdText);

export const isNwcPendingApproval = (value: unknown): value is NwcPendingApproval =>
  isRecord(value) &&
  hasExactly(value, PENDING_FIELDS) &&
  isHex64(value.appSecret) &&
  isHex64(value.appPubkey) &&
  isHex64(value.state) &&
  isRelayUrlList(value.relayUrls) &&
  typeof value.startedAtMs === 'number' &&
  Number.isFinite(value.startedAtMs) &&
  value.startedAtMs >= 0 &&
  isAccountIdText(value.accountIdText);

export const isNwcDisplayCache = (value: unknown): value is NwcDisplayCache =>
  isRecord(value) &&
  hasExactly(value, DISPLAY_FIELDS) &&
  (value.balanceSats === null ||
    (typeof value.balanceSats === 'number' &&
      Number.isSafeInteger(value.balanceSats) &&
      value.balanceSats >= 0)) &&
  isStringOrNull(value.address) &&
  Array.isArray(value.capabilities) &&
  value.capabilities.every(isDisplayCapability);

const keychainAccessibleFor = (
  accessibility: NwcKeychainAccessibility
): SecureStore.KeychainAccessibilityConstant =>
  accessibility === 'when_unlocked'
    ? SecureStore.WHEN_UNLOCKED
    : SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY;

/**
 * Readable after the first unlock since boot, never migrated to another device. No
 * `requireAuthentication`, because a boost is sent while the app is open, and no
 * `keychainService`. On Android, the `expo-secure-store` plugin in `app.config.ts`
 * (`configureAndroidBackup`) sets `android:fullBackupContent` and
 * `android:dataExtractionRules` to the module rules that omit the `SecureStore` shared
 * preferences from cloud backup and device transfer.
 */
const secureStoreOptions = (
  accessibility: NwcKeychainAccessibility
): SecureStore.SecureStoreOptions => ({
  keychainAccessible: keychainAccessibleFor(accessibility),
});

export const deviceSecureStorage: NwcSecureStorage = {
  getItem: (key) =>
    SecureStore.getItemAsync(key, secureStoreOptions('after_first_unlock_this_device_only')),
  setItem: (key, value) =>
    SecureStore.setItemAsync(key, value, secureStoreOptions('after_first_unlock_this_device_only')),
  deleteItem: (key, accessibility) =>
    SecureStore.deleteItemAsync(key, secureStoreOptions(accessibility)),
};

const deleteQuietly = async (storage: NwcSecureStorage, key: string): Promise<void> => {
  try {
    await storage.deleteItem(key, 'after_first_unlock_this_device_only');
  } catch {
    // The next read deletes it again.
  }
};

type GuardedRead<T> =
  { status: 'absent' } | { status: 'saved'; value: T } | { status: 'unreadable' };

/** A record that is not JSON or fails its guard is deleted and reads as absent. */
const readGuarded = async <T>(
  storage: NwcSecureStorage,
  key: string,
  guard: (value: unknown) => value is T
): Promise<GuardedRead<T>> => {
  let raw: string | null;
  try {
    raw = await storage.getItem(key);
  } catch {
    return { status: 'unreadable' };
  }
  if (raw === null) {
    return { status: 'absent' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (!guard(parsed)) {
    await deleteQuietly(storage, key);
    return { status: 'absent' };
  }
  return { status: 'saved', value: parsed };
};

const writeGuarded = async (
  storage: NwcSecureStorage,
  key: string,
  value: unknown,
  guard: (value: unknown) => boolean
): Promise<void> => {
  if (!guard(value)) {
    throw new Error(INVALID_RECORD_MESSAGE);
  }
  try {
    await storage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(WRITE_FAILED_MESSAGE);
  }
};

/**
 * Deletes the connection, the pending approval, the display cache, and the remembered boost
 * payment method. Every delete is attempted even when an earlier one fails. Never rejects.
 * `boost.sender_name` and `boost.amount_by_method` are not touched.
 */
export const clearNwcDeviceConnection = async (
  storage: NwcSecureStorage = deviceSecureStorage
): Promise<void> => {
  const results = await Promise.allSettled([
    storage.deleteItem(NWC_CONNECTION_KEY, 'after_first_unlock_this_device_only'),
    storage.deleteItem(NWC_PENDING_KEY, 'after_first_unlock_this_device_only'),
    storage.deleteItem(NWC_DISPLAY_KEY, 'after_first_unlock_this_device_only'),
    clearBoostPaymentMethodPreference(),
  ]);
  if (results.some((result) => result.status === 'rejected')) {
    console.warn(CLEAR_FAILED_MESSAGE);
  }
};

/**
 * Deletes Alby wallet entries an earlier build stored with `WHEN_UNLOCKED`. Each key is deleted
 * under both keychain classes so iOS finds the item whichever class it carries. A missing key or
 * a failed delete is ignored, and no value is read.
 */
export const dropLegacyAlbyWalletSecrets = async (
  storage: NwcSecureStorage = deviceSecureStorage
): Promise<void> => {
  await Promise.allSettled(
    LEGACY_ALBY_WALLET_KEYS.flatMap((key) => [
      storage.deleteItem(key, 'when_unlocked'),
      storage.deleteItem(key, 'after_first_unlock_this_device_only'),
    ])
  );
};

/**
 * Deletes the wallet when this install has not been seen yet. A failed marker read deletes
 * nothing and writes nothing, so the next launch can try again. A failed key delete leaves the
 * marker unwritten for the same reason. Never rejects.
 */
export const wipeWalletOnFreshInstall = async (
  storage: NwcSecureStorage = deviceSecureStorage
): Promise<void> => {
  let marker: string | null;
  try {
    marker = await AsyncStorage.getItem(NWC_INSTALL_MARKER_KEY);
  } catch {
    return;
  }
  if (marker !== null) {
    return;
  }

  const deleted = await Promise.allSettled(
    NWC_WALLET_KEYS.map((key) => storage.deleteItem(key, 'after_first_unlock_this_device_only'))
  );
  if (deleted.some((result) => result.status === 'rejected')) {
    return;
  }

  try {
    await AsyncStorage.setItem(NWC_INSTALL_MARKER_KEY, NWC_INSTALL_MARKER_VALUE);
  } catch {
    // The wallet keys are already gone. The next launch writes the marker.
  }
};

export const createNwcDeviceStore = (
  storage: NwcSecureStorage = deviceSecureStorage
): NwcDeviceStore => ({
  readConnection: async () => {
    const read = await readGuarded(storage, NWC_CONNECTION_KEY, isNwcStoredConnection);
    if (read.status === 'unreadable') {
      return { status: 'credential_unreadable' };
    }
    if (read.status === 'absent') {
      return { status: 'absent' };
    }
    return { status: 'saved', connection: read.value };
  },
  writeConnection: (connection) =>
    writeGuarded(storage, NWC_CONNECTION_KEY, connection, isNwcStoredConnection),
  readPending: async () => {
    const read = await readGuarded(storage, NWC_PENDING_KEY, isNwcPendingApproval);
    return read.status === 'saved' ? read.value : null;
  },
  writePending: (pending) => writeGuarded(storage, NWC_PENDING_KEY, pending, isNwcPendingApproval),
  deletePending: () => deleteQuietly(storage, NWC_PENDING_KEY),
  readDisplay: async () => {
    const read = await readGuarded(storage, NWC_DISPLAY_KEY, isNwcDisplayCache);
    return read.status === 'saved' ? read.value : null;
  },
  writeDisplay: (display) => writeGuarded(storage, NWC_DISPLAY_KEY, display, isNwcDisplayCache),
  clear: () => clearNwcDeviceConnection(storage),
});
