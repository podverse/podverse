import type { PropsWithChildren } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import type { DTOAccount } from '@podverse/helpers/dto';

import { getMobileConfig } from '../config';
// Import the repository from its module (not the data barrel) to avoid an import cycle through
// the auth barrel.
import { accountRepository } from '../data/repositories/accountRepository';
import { addByRssCredentialStore } from '../data/repositories/addByRssCredentialStore';
import { followedDirectoryRepository } from '../data/repositories/followedDirectoryRepository';
import { homeClipsCacheRepository } from '../data/repositories/homeClipsCacheRepository';
import { homeLivestreamsCacheRepository } from '../data/repositories/homeLivestreamsCacheRepository';
import { playlistRepository } from '../data/repositories/playlistRepository';
import { queueRepository } from '../data/repositories/queueRepository';
import { debugTrace } from '../debug/debugTraceRuntime';
import { resolveSupportedLocale } from '../i18n/locale';
import { startFcmTokenRefreshSync, stopFcmTokenRefreshSync } from '../push/fcmDeviceSync';
import { shouldRequestForegroundSync } from '../sync/foregroundAppSync';
import { disconnectNwc, resumeNwcApproval } from '../v4v/nwc/nwcController';
import {
  clearNwcDeviceConnection,
  dropLegacyAlbyWalletSecrets,
  wipeWalletOnFreshInstall,
} from '../v4v/nwc/nwcSecretStore';
import {
  adoptStoredCredentials,
  advanceAuthSessionGeneration,
  getAuthSessionGeneration,
  primeAccessTokenRefresh,
  refreshAccessTokenSingleFlight,
  rememberAccessToken,
  rememberSavedCredentials,
} from './authRequestWithRefresh';
import { shouldResetLeakedE2eSession } from './e2eSessionReset';
import type { ClearSession } from './forcedLogoutNotice';
import {
  clearForcedLogoutNotice,
  markForcedLogout,
  shouldNotifyForcedLogout,
} from './forcedLogoutNotice';
import { logoutWithMobileRevoke } from './logoutWithMobileRevoke';
import {
  clearAllSecureTokens,
  readSecureTokenResult,
  writeSecureToken,
} from './secureTokenStorage';
import { reconcileAccountPrefsFromAccount } from './syncAccountPrefs';

export type AuthStatus = 'unknown' | 'anonymous' | 'authenticated';

export type SetTokensInput = {
  accessToken: string;
  refreshToken: string;
  /** Sign-in sets this so the wallet from the previous person is removed. */
  replacingSession?: boolean;
};

/** Fixed trace code. The failure itself is not recorded: the message can carry a secret. */
export const NWC_WALLET_CLEAR_FAILED_TRACE = 'nwc_wallet_clear_failed';

const runWalletClearStep = async (step: () => Promise<void>): Promise<void> => {
  try {
    await step();
    return;
  } catch {
    // One retry. The thrown value is dropped so a secret in it cannot reach the trace.
  }
  try {
    await step();
  } catch {
    debugTrace.note('session', NWC_WALLET_CLEAR_FAILED_TRACE);
  }
};

/**
 * Drops the in-memory wallet, then the stored connection. Each step runs even when the
 * other step fails, and the caller continues either way.
 */
const clearWalletForSessionEdge = async (): Promise<void> => {
  await runWalletClearStep(disconnectNwc);
  await runWalletClearStep(() => clearNwcDeviceConnection());
};

type AuthSessionHost = {
  setAccessToken: (value: string | null) => void;
  setAccount: (account: DTOAccount | null) => void;
  setError: (value: string | null) => void;
  setRefreshToken: (value: string | null) => void;
  setStatus: (status: AuthStatus) => void;
};

export const createAuthSessionActions = (
  host: AuthSessionHost
): {
  clearSession: ClearSession;
  hydrateFromSecureStorage: () => Promise<void>;
  setTokens: (tokens: SetTokensInput) => Promise<void>;
} => {
  // Concurrent 401s all race into clearSession; they share one wipe rather than each re-clearing
  // storage, re-marking the notice, and re-running repository clears. The first call's notice is
  // the one recorded. Every 401 for one ended session carries the same notice.
  let clearSessionInFlight: Promise<void> | null = null;
  const hydrateFromSecureStorageRef: { current: () => Promise<void> } = {
    current: async () => undefined,
  };

  const setTokens = async ({
    accessToken,
    refreshToken,
    replacingSession,
  }: SetTokensInput): Promise<void> => {
    const generationAtStart = getAuthSessionGeneration();
    if (replacingSession === true) {
      await clearWalletForSessionEdge();
      // Sign-out during the wallet clear ended this session. Publishing these tokens
      // would open it again.
      if (generationAtStart !== getAuthSessionGeneration()) {
        return;
      }
    }
    // Publish before the keychain write so a request already in flight sees this access token.
    rememberAccessToken(accessToken);
    await Promise.all([
      writeSecureToken('accessToken', accessToken),
      // The refresh token becomes sendable only once the keychain holds it, and only for the
      // session the write started in.
      writeSecureToken('refreshToken', refreshToken).then(() => {
        if (generationAtStart === getAuthSessionGeneration()) {
          rememberSavedCredentials(accessToken, refreshToken);
        }
      }),
      // Holding valid credentials again settles the question, whether the user acted on the notice
      // or logged in without ever seeing it.
      clearForcedLogoutNotice(),
    ]);

    // Sign-out during the keychain write already cleared the published tokens.
    if (generationAtStart !== getAuthSessionGeneration()) {
      return;
    }

    host.setAccessToken(accessToken);
    host.setRefreshToken(refreshToken);
    host.setStatus('authenticated');
    host.setError(null);
  };

  const clearSession: ClearSession = async (reason, notice = null) => {
    if (clearSessionInFlight !== null) {
      return clearSessionInFlight;
    }

    const clearPromise = (async () => {
      // Bump before any await so an in-flight refresh cannot write tokens after this clear starts.
      advanceAuthSessionGeneration();
      // Remove the wallet secret before the tokens. A crash between those steps leaves no
      // secret, and a wallet failure still lets the token delete run.
      await clearWalletForSessionEdge();
      const traceAbandoned = debugTrace.abandon();

      await clearAllSecureTokens();

      // Usernames and passwords for feeds this phone keeps for an account stay in SecureStore,
      // keyed to that account. Usernames and passwords for feeds the account follows on the
      // server end with the session. Credentials saved while signed out stay.
      try {
        await addByRssCredentialStore.clearAccountCredentials();
      } catch (credentialError) {
        console.warn(
          'Failed to clear add-by-RSS credentials during session reset',
          credentialError
        );
      }

      if (shouldNotifyForcedLogout(reason)) {
        try {
          await markForcedLogout({ notice });
        } catch (markError) {
          console.warn('Failed to record the forced-logout notice', markError);
        }
      }

      try {
        // Account data goes with the session: the account snapshot, queue data, playlists, followed
        // accounts and people, the subscribed livestreams page Home paints from, and the subscribed
        // clips snapshot.
        // Subscriptions and add-by-RSS feeds are the device's data; a signed-out user keeps
        // browsing and playing them. Staged rows from the previous app's signed-out
        // subscriptions are device data too, and a session end leaves them in place.
        await accountRepository.clearSnapshot();
        await queueRepository.clearAll();
        await playlistRepository.clearAll();
        await followedDirectoryRepository.clear();
        await homeLivestreamsCacheRepository.clear();
        await homeClipsCacheRepository.clear();
      } catch (snapshotError) {
        console.warn('Failed to clear cached account data during session reset', snapshotError);
      }

      try {
        await traceAbandoned;
      } catch (traceError) {
        console.warn('Failed to clear the debug trace during session reset', traceError);
      }

      host.setAccessToken(null);
      host.setRefreshToken(null);
      host.setAccount(null);
      host.setError(null);
      host.setStatus('anonymous');
    })();

    clearSessionInFlight = clearPromise;
    try {
      await clearPromise;
    } finally {
      clearSessionInFlight = null;
    }
  };

  const hydrateFromSecureStorage = async (): Promise<void> => {
    // Every cold start, whether or not the wallet screen is ever opened. Never rejects.
    await dropLegacyAlbyWalletSecrets();
    await wipeWalletOnFreshInstall();

    if (await shouldResetLeakedE2eSession()) {
      await clearSession('reset');
      return;
    }

    const [accessResult, refreshResult] = await Promise.all([
      readSecureTokenResult('accessToken'),
      readSecureTokenResult('refreshToken'),
    ]);

    // Store unreadable (e.g. before first unlock) is not signed-out — leave status unknown and
    // retry; never clearSession from a failed read.
    if (accessResult.status === 'unavailable' || refreshResult.status === 'unavailable') {
      console.warn('SecureStore unavailable during auth bootstrap; will retry');
      setTimeout(() => {
        void hydrateFromSecureStorageRef.current();
      }, 1000);
      return;
    }

    const storedAccessToken = accessResult.value;
    const storedRefreshToken = refreshResult.value;

    host.setAccessToken(storedAccessToken);
    host.setRefreshToken(storedRefreshToken);
    if (storedAccessToken === null) {
      // No session on this phone. Drop a wallet left behind before the app is anonymous.
      await clearWalletForSessionEdge();
      host.setStatus('anonymous');
      return;
    }

    // Rewriting with AFTER_FIRST_UNLOCK keeps a token stored under a stricter keychain class
    // readable by background work while the phone is locked.
    try {
      await writeSecureToken('accessToken', storedAccessToken);
      if (storedRefreshToken !== null && storedRefreshToken !== '') {
        await writeSecureToken('refreshToken', storedRefreshToken);
      }
    } catch (rewriteError) {
      console.warn(
        'Failed to rewrite auth tokens with updated keychain accessibility',
        rewriteError
      );
    }

    if (storedRefreshToken !== null) {
      adoptStoredCredentials(storedAccessToken, storedRefreshToken);
    }

    // Both sources here are local — SecureStore for the tokens, SQLite for the account — so the
    // shell renders at the correct signed-in state without a single request. `SyncProvider` sees
    // the resolved status and queues the refresh behind the app being usable.
    let cachedAccount: DTOAccount | null = null;
    try {
      cachedAccount = await accountRepository.getSnapshot();
      if (cachedAccount !== null) {
        host.setAccount(cachedAccount);
        await reconcileAccountPrefsFromAccount(cachedAccount);
      }
    } catch (snapshotError) {
      console.warn('Failed to read cached account snapshot during auth bootstrap', snapshotError);
    }

    // Holding tokens is what makes a session, not having fetched the account. A first launch after
    // login has no snapshot yet and still belongs in the authenticated shell; the account details
    // arrive behind the sync indicator.
    host.setStatus('authenticated');
    host.setError(null);

    // The controller reads the account owner from this cached snapshot. Resume after it is loaded
    // so an app killed during the browser handoff can finish a pending approval within its window.
    if (cachedAccount !== null) {
      void resumeNwcApproval().catch(() => undefined);
    }

    if (storedRefreshToken !== null) {
      primeAccessTokenRefresh({
        accessToken: storedAccessToken,
        clearSession,
        refreshToken: storedRefreshToken,
        setTokens,
      });
    }
  };
  hydrateFromSecureStorageRef.current = hydrateFromSecureStorage;

  return { clearSession, hydrateFromSecureStorage, setTokens };
};

type AuthContextValue = {
  account: DTOAccount | null;
  accessToken: string | null;
  clearSession: ClearSession;
  error: string | null;
  hydrateFromSecureStorage: () => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: string | null;
  refreshWithStoredToken: () => Promise<string | null>;
  setAccount: (account: DTOAccount | null) => void;
  setError: (value: string | null) => void;
  setTokens: (tokens: SetTokensInput) => Promise<void>;
  status: AuthStatus;
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [account, setAccount] = useState<DTOAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>('unknown');
  const [actions] = useState(() =>
    createAuthSessionActions({
      setAccessToken,
      setAccount,
      setError,
      setRefreshToken,
      setStatus,
    })
  );
  const { clearSession, hydrateFromSecureStorage, setTokens } = actions;

  /** The foreground listener reads the current pair without re-subscribing on every refresh. */
  const primeDepsRef = useRef({ accessToken, clearSession, refreshToken, setTokens, status });
  primeDepsRef.current = { accessToken, clearSession, refreshToken, setTokens, status };

  const refreshWithStoredToken = useCallback(async () => {
    return refreshAccessTokenSingleFlight({
      clearSession,
      refreshToken,
      setTokens,
    });
  }, [clearSession, refreshToken, setTokens]);

  const logout = useCallback(async () => {
    await logoutWithMobileRevoke({
      accessToken,
      clearSession,
      refreshToken,
    });
  }, [accessToken, clearSession, refreshToken]);

  useEffect(() => {
    void hydrateFromSecureStorage();
  }, [hydrateFromSecureStorage]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previous = previousState;
      previousState = nextState;
      if (!shouldRequestForegroundSync(previous, nextState)) {
        return;
      }
      const { accessToken, clearSession, refreshToken, setTokens, status } = primeDepsRef.current;
      if (status !== 'authenticated' || refreshToken === null) {
        return;
      }
      primeAccessTokenRefresh({ accessToken, clearSession, refreshToken, setTokens });
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (status !== 'authenticated') {
      stopFcmTokenRefreshSync();
      return;
    }

    if (getMobileConfig().pushProvider !== 'fcm') {
      stopFcmTokenRefreshSync();
      return;
    }

    const locale = resolveSupportedLocale(
      account?.account_settings?.account_settings_locale?.locale
    );
    startFcmTokenRefreshSync({
      auth: { accessToken, clearSession, refreshToken, setTokens },
      locale,
    });

    return () => {
      stopFcmTokenRefreshSync();
    };
  }, [accessToken, account, clearSession, refreshToken, setTokens, status]);

  const value = useMemo<AuthContextValue>(() => {
    return {
      account,
      accessToken,
      clearSession,
      error,
      hydrateFromSecureStorage,
      logout,
      refreshToken,
      refreshWithStoredToken,
      setAccount,
      setError,
      setTokens,
      status,
    };
  }, [
    account,
    accessToken,
    clearSession,
    error,
    hydrateFromSecureStorage,
    logout,
    refreshToken,
    refreshWithStoredToken,
    setTokens,
    status,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
};
