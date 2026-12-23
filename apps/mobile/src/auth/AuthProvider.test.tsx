import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  NwcControllerStore,
  NwcDisplayRecord,
  NwcPendingRecord,
  NwcStoredConnection,
} from '@podverse/v4v-btc-ln';
import { createNwcController } from '@podverse/v4v-btc-ln';

const harness = vi.hoisted(() => {
  const calls: string[] = [];
  let secret: string | null = null;
  let access: string | null = null;
  let refresh: string | null = null;
  let accountSnapshot: { id: number; id_text: string; verified: boolean } | null = null;
  let disconnectImpl: () => Promise<void> = async () => {
    calls.push('disconnect');
  };
  let clearImpl: () => Promise<void> = async () => {
    calls.push('clear-store');
    secret = null;
  };
  const note = vi.fn();
  const disconnectNwc = vi.fn(async () => {
    await disconnectImpl();
  });
  const resumeNwcApproval = vi.fn(async () => undefined);
  const clearNwcDeviceConnection = vi.fn(async () => {
    await clearImpl();
  });
  const dropLegacyAlbyWalletSecrets = vi.fn(async () => undefined);
  const wipeWalletOnFreshInstall = vi.fn(async () => undefined);
  const clearAllSecureTokens = vi.fn(async () => {
    calls.push('clear-tokens');
    access = null;
    refresh = null;
  });
  const createMobileApiRequestService = vi.fn();

  return {
    calls,
    clearAllSecureTokens,
    clearNwcDeviceConnection,
    createMobileApiRequestService,
    disconnectNwc,
    resumeNwcApproval,
    dropLegacyAlbyWalletSecrets,
    wipeWalletOnFreshInstall,
    note,
    get access(): string | null {
      return access;
    },
    set access(value: string | null) {
      access = value;
    },
    get accountSnapshot(): { id: number; id_text: string; verified: boolean } | null {
      return accountSnapshot;
    },
    set accountSnapshot(value: { id: number; id_text: string; verified: boolean } | null) {
      accountSnapshot = value;
    },
    get refresh(): string | null {
      return refresh;
    },
    set refresh(value: string | null) {
      refresh = value;
    },
    get secret(): string | null {
      return secret;
    },
    set secret(value: string | null) {
      secret = value;
    },
    setClearImpl(impl: () => Promise<void>): void {
      clearImpl = impl;
    },
    setDisconnectImpl(impl: () => Promise<void>): void {
      disconnectImpl = impl;
    },
    reset(): void {
      calls.length = 0;
      secret = null;
      access = null;
      refresh = null;
      note.mockClear();
      disconnectNwc.mockClear();
      resumeNwcApproval.mockClear();
      clearNwcDeviceConnection.mockClear();
      dropLegacyAlbyWalletSecrets.mockClear();
      wipeWalletOnFreshInstall.mockClear();
      clearAllSecureTokens.mockClear();
      createMobileApiRequestService.mockReset();
      accountSnapshot = null;
      disconnectImpl = async () => {
        calls.push('disconnect');
      };
      clearImpl = async () => {
        calls.push('clear-store');
        secret = null;
      };
    },
  };
});

vi.mock('../config', () => ({
  getMobileConfig: () => ({ pushProvider: 'none' }),
}));

vi.mock('../data/repositories/accountRepository', () => ({
  accountRepository: {
    clearSnapshot: async () => undefined,
    getSnapshot: async () => harness.accountSnapshot,
  },
}));

vi.mock('../data/repositories/addByRssCredentialStore', () => ({
  addByRssCredentialStore: {
    clearAccountCredentials: async () => undefined,
  },
}));

vi.mock('../data/repositories/followedDirectoryRepository', () => ({
  followedDirectoryRepository: {
    clear: async () => undefined,
  },
}));

vi.mock('../data/repositories/homeClipsCacheRepository', () => ({
  homeClipsCacheRepository: {
    clear: async () => undefined,
  },
}));

vi.mock('../data/repositories/homeLivestreamsCacheRepository', () => ({
  homeLivestreamsCacheRepository: {
    clear: async () => undefined,
  },
}));

vi.mock('../data/repositories/playlistRepository', () => ({
  playlistRepository: {
    clearAll: async () => undefined,
  },
}));

vi.mock('../data/repositories/queueRepository', () => ({
  queueRepository: {
    clearAll: async () => undefined,
  },
}));

vi.mock('../debug/debugTraceRuntime', () => ({
  debugTrace: {
    abandon: async () => undefined,
    note: (...args: unknown[]) => harness.note(...args),
  },
}));

vi.mock('../i18n/locale', () => ({
  resolveSupportedLocale: () => 'en',
}));

vi.mock('../net/connectivity', () => ({
  reportNetworkOutcome: () => undefined,
}));

vi.mock('../prefs/offlineMode', () => ({
  OfflineModeEnabledError: class OfflineModeEnabledError extends Error {
    constructor() {
      super('Offline Mode is enabled');
      this.name = 'OfflineModeEnabledError';
    }
  },
  isOfflineModeEnabled: () => false,
}));

vi.mock('../push/fcmDeviceSync', () => ({
  startFcmTokenRefreshSync: () => undefined,
  stopFcmTokenRefreshSync: () => undefined,
}));

vi.mock('../v4v/nwc/nwcController', () => ({
  disconnectNwc: () => harness.disconnectNwc(),
  resumeNwcApproval: () => harness.resumeNwcApproval(),
}));

vi.mock('../v4v/nwc/nwcSecretStore', () => ({
  clearNwcDeviceConnection: () => harness.clearNwcDeviceConnection(),
  dropLegacyAlbyWalletSecrets: () => harness.dropLegacyAlbyWalletSecrets(),
  wipeWalletOnFreshInstall: () => harness.wipeWalletOnFreshInstall(),
}));

vi.mock('./e2eSessionReset', () => ({
  shouldResetLeakedE2eSession: async () => false,
}));

vi.mock('./forcedLogoutNotice', () => ({
  clearForcedLogoutNotice: async () => undefined,
  markForcedLogout: async () => undefined,
  shouldNotifyForcedLogout: (reason: string) => reason === 'session_expired',
}));

vi.mock('./logoutWithMobileRevoke', () => ({
  logoutWithMobileRevoke: async () => undefined,
}));

vi.mock('./mobileApi', () => ({
  createMobileApiRequestService: (...args: unknown[]) =>
    harness.createMobileApiRequestService(...args),
}));

vi.mock('./secureTokenStorage', () => ({
  clearAllSecureTokens: () => harness.clearAllSecureTokens(),
  readSecureTokenResult: async (key: string) => ({
    status: 'ok' as const,
    value: key === 'refreshToken' ? harness.refresh : harness.access,
  }),
  writeSecureToken: async () => undefined,
}));

vi.mock('./syncAccountPrefs', () => ({
  reconcileAccountPrefsFromAccount: async () => undefined,
}));

vi.mock('./authRequestWithRefresh', async () => {
  const actual = await vi.importActual<typeof import('./authRequestWithRefresh')>(
    './authRequestWithRefresh'
  );
  return {
    ...actual,
    rememberAccessToken: (accessToken: string) => {
      harness.calls.push('remember-access');
      actual.rememberAccessToken(accessToken);
    },
  };
});

import {
  type AuthStatus,
  createAuthSessionActions,
  NWC_WALLET_CLEAR_FAILED_TRACE,
  type SetTokensInput,
} from './AuthProvider';
import {
  advanceAuthSessionGeneration,
  refreshAccessTokenSingleFlight,
} from './authRequestWithRefresh';

const startSession = (): {
  actions: ReturnType<typeof createAuthSessionActions>;
  getStatus: () => AuthStatus;
} => {
  let status: AuthStatus = 'unknown';
  const actions = createAuthSessionActions({
    setAccessToken: () => undefined,
    setAccount: () => undefined,
    setError: () => undefined,
    setRefreshToken: () => undefined,
    setStatus: (next) => {
      status = next;
      harness.calls.push(`status:${next}`);
    },
  });
  return { actions, getStatus: () => status };
};

const flushMicrotasks = async (): Promise<void> => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
};

describe('session wallet clear', () => {
  beforeEach(() => {
    harness.reset();
    advanceAuthSessionGeneration();
  });

  it('clears the wallet before the tokens and stays unknown until that clear finishes', async () => {
    harness.secret = 'c'.repeat(64);
    let releaseClear: () => void = () => undefined;
    const clearGate = new Promise<void>((resolve) => {
      releaseClear = resolve;
    });
    let enteredClear: () => void = () => undefined;
    const enteredClearGate = new Promise<void>((resolve) => {
      enteredClear = resolve;
    });
    harness.setClearImpl(async () => {
      harness.calls.push('clear-store');
      enteredClear();
      await clearGate;
      harness.secret = null;
    });
    const session = startSession();

    const clearing = session.actions.clearSession('user_logout');
    await enteredClearGate;

    expect(harness.calls).toContain('disconnect');
    expect(harness.calls.indexOf('disconnect')).toBeLessThan(harness.calls.indexOf('clear-store'));
    expect(harness.calls).not.toContain('clear-tokens');
    expect(session.getStatus()).toBe('unknown');

    releaseClear();
    await clearing;

    expect(harness.calls.indexOf('clear-store')).toBeLessThan(
      harness.calls.indexOf('clear-tokens')
    );
    expect(harness.calls.indexOf('clear-tokens')).toBeLessThan(
      harness.calls.indexOf('status:anonymous')
    );
    expect(session.getStatus()).toBe('anonymous');
    expect(harness.secret).toBeNull();
  });

  it('still deletes the tokens when the wallet clear fails and records a fixed code', async () => {
    const marker = 'wallet-secret-marker';
    harness.setDisconnectImpl(async () => {
      throw new Error(marker);
    });
    harness.setClearImpl(async () => {
      throw new Error(marker);
    });
    const session = startSession();

    await session.actions.clearSession('user_logout');

    expect(harness.disconnectNwc).toHaveBeenCalledTimes(2);
    expect(harness.clearNwcDeviceConnection).toHaveBeenCalledTimes(2);
    expect(harness.clearAllSecureTokens).toHaveBeenCalledTimes(1);
    expect(harness.note).toHaveBeenCalledTimes(2);
    expect(harness.note).toHaveBeenCalledWith('session', NWC_WALLET_CLEAR_FAILED_TRACE);
    expect(JSON.stringify(harness.note.mock.calls)).not.toContain(marker);
    expect(session.getStatus()).toBe('anonymous');
  });

  it('retries a wallet step once and skips the trace when the retry succeeds', async () => {
    let disconnects = 0;
    harness.setDisconnectImpl(async () => {
      disconnects += 1;
      if (disconnects === 1) {
        throw new Error('first');
      }
      harness.calls.push('disconnect');
    });
    const session = startSession();

    await session.actions.clearSession('user_logout');

    expect(harness.disconnectNwc).toHaveBeenCalledTimes(2);
    expect(harness.clearNwcDeviceConnection).toHaveBeenCalledTimes(1);
    expect(harness.note).not.toHaveBeenCalled();
    expect(harness.clearAllSecureTokens).toHaveBeenCalledTimes(1);
  });

  it('starts anonymous and clears a stored wallet when no access token is stored', async () => {
    harness.secret = 'd'.repeat(64);
    harness.access = null;
    harness.refresh = null;
    const session = startSession();

    await session.actions.hydrateFromSecureStorage();

    expect(harness.dropLegacyAlbyWalletSecrets).toHaveBeenCalledTimes(1);
    expect(harness.wipeWalletOnFreshInstall).toHaveBeenCalledTimes(1);
    expect(harness.calls.indexOf('disconnect')).toBeLessThan(harness.calls.indexOf('clear-store'));
    expect(harness.calls.indexOf('clear-store')).toBeLessThan(
      harness.calls.indexOf('status:anonymous')
    );
    expect(session.getStatus()).toBe('anonymous');
    expect(harness.secret).toBeNull();
  });

  it('resumes a pending NWC approval on cold start after auth and a cached account load', async () => {
    harness.access = 'access';
    harness.refresh = 'refresh';
    harness.accountSnapshot = { id: 2, id_text: 'account2', verified: true };
    const session = startSession();

    await session.actions.hydrateFromSecureStorage();
    await flushMicrotasks();

    expect(session.getStatus()).toBe('authenticated');
    expect(harness.resumeNwcApproval).toHaveBeenCalledTimes(1);
  });

  it('does not resume NWC on a cold start without a cached account snapshot', async () => {
    harness.access = 'access';
    harness.refresh = 'refresh';
    harness.accountSnapshot = null;
    const session = startSession();

    await session.actions.hydrateFromSecureStorage();
    await flushMicrotasks();

    expect(session.getStatus()).toBe('authenticated');
    expect(harness.resumeNwcApproval).not.toHaveBeenCalled();
  });

  it('does not resume NWC on a signed-out cold start', async () => {
    harness.access = null;
    harness.refresh = null;
    harness.accountSnapshot = { id: 2, id_text: 'account2', verified: true };
    const session = startSession();

    await session.actions.hydrateFromSecureStorage();
    await flushMicrotasks();

    expect(session.getStatus()).toBe('anonymous');
    expect(harness.resumeNwcApproval).not.toHaveBeenCalled();
  });

  it('clears a stored wallet on sign-in before the access token is published', async () => {
    harness.secret = 'e'.repeat(64);
    const session = startSession();

    await session.actions.setTokens({
      accessToken: 'access',
      refreshToken: 'refresh',
      replacingSession: true,
    });

    expect(harness.calls.indexOf('disconnect')).toBeLessThan(harness.calls.indexOf('clear-store'));
    expect(harness.calls.indexOf('clear-store')).toBeLessThan(
      harness.calls.indexOf('remember-access')
    );
    expect(harness.calls.indexOf('remember-access')).toBeLessThan(
      harness.calls.indexOf('status:authenticated')
    );
    expect(session.getStatus()).toBe('authenticated');
    expect(harness.secret).toBeNull();
  });

  it('keeps the wallet when a token refresh saves a new pair', async () => {
    harness.secret = 'f'.repeat(64);
    const session = startSession();
    const seen: SetTokensInput[] = [];
    harness.createMobileApiRequestService.mockImplementation(() => ({
      reqAuthMobileRefresh: async () => ({
        access_token: 'next-access',
        refresh_token: 'next-refresh',
      }),
    }));

    await expect(
      refreshAccessTokenSingleFlight({
        clearSession: session.actions.clearSession,
        refreshToken: 'refresh',
        setTokens: async (input) => {
          seen.push(input);
          await session.actions.setTokens(input);
        },
      })
    ).resolves.toBe('next-access');

    expect(seen).toEqual([{ accessToken: 'next-access', refreshToken: 'next-refresh' }]);
    expect(harness.calls).not.toContain('disconnect');
    expect(harness.calls).not.toContain('clear-store');
    expect(harness.secret).toBe('f'.repeat(64));
    expect(session.getStatus()).toBe('authenticated');
  });

  it('leaves the wallet store empty when a save finishes after sign-out', async () => {
    const walletPubkey = 'b'.repeat(64);
    const secret = 'a'.repeat(64);
    const records: {
      connection: NwcStoredConnection | null;
      display: NwcDisplayRecord | null;
      pending: NwcPendingRecord | null;
    } = { connection: null, display: null, pending: null };
    const store: NwcControllerStore = {
      clear: async () => {
        records.connection = null;
        records.display = null;
        records.pending = null;
      },
      deletePending: async () => {
        records.pending = null;
      },
      readConnection: async () =>
        records.connection === null
          ? { status: 'absent' }
          : { status: 'saved', connection: records.connection },
      readDisplay: async () => records.display,
      readPending: async () => records.pending,
      writeConnection: async (connection) => {
        records.connection = connection;
      },
      writeDisplay: async (display) => {
        records.display = display;
      },
      writePending: async (pending) => {
        records.pending = pending;
      },
    };
    let releaseWrite: () => void = () => undefined;
    const writeGate = new Promise<void>((resolve) => {
      releaseWrite = resolve;
    });
    let enteredWrite: () => void = () => undefined;
    const enteredWriteGate = new Promise<void>((resolve) => {
      enteredWrite = resolve;
    });
    let writes = 0;
    const writeConnection = store.writeConnection.bind(store);
    store.writeConnection = async (connection) => {
      writes += 1;
      enteredWrite();
      await writeGate;
      await writeConnection(connection);
    };
    const controller = createNwcController({
      allowInsecureRelay: false,
      appName: 'Podverse',
      createWalletClient: () => ({
        close: () => undefined,
        getBalance: async () => ({ balance: 21_000 }),
        getInfo: async () => ({
          lud16: 'listener@example.com',
          methods: ['pay_invoice', 'pay_keysend', 'get_balance', 'get_info'],
        }),
      }),
      openUrl: async () => undefined,
      relayUrl: 'wss://relay.example/v1',
      returnTo: null,
      store,
    });
    harness.setDisconnectImpl(async () => {
      harness.calls.push('disconnect');
      await controller.disconnect();
    });
    harness.setClearImpl(async () => {
      harness.calls.push('clear-store');
      await store.clear();
    });
    const session = startSession();
    const saving = controller.connectWithUri(
      `nostr+walletconnect://${walletPubkey}?relay=${encodeURIComponent(
        'wss://relay.example/v1'
      )}&secret=${secret}`
    );
    await enteredWriteGate;

    await session.actions.clearSession('user_logout');

    expect(session.getStatus()).toBe('anonymous');
    expect(writes).toBe(1);
    expect(records.connection).toBeNull();

    releaseWrite();
    await saving;
    await flushMicrotasks();

    expect(writes).toBe(1);
    expect(records.connection).toBeNull();
    expect(records.display).toBeNull();
    expect(records.pending).toBeNull();
    expect(JSON.stringify(records)).not.toContain(secret);
  });
});
