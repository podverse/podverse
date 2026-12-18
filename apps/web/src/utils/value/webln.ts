import type { BoostKeysendPayment, BoostPaymentProvider } from '@podverse/v4v-btc-ln/web';
import { paymentPreimageFromWalletResult } from '@podverse/v4v-btc-ln/web';
import type {
  BoostPaymentBalance,
  BoostPaymentCapability,
  BoostPaymentConnectResult,
  BoostPaymentMethodAdapter,
  BoostPaymentMethodState,
} from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_CONNECTING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  createBoostPaymentMethodStateStore,
  getBoostPaymentMethod,
} from '@podverse/v4v-helpers';

type WeblnKeysendOptions = {
  destination: string;
  amount: number;
  customRecords?: Record<string, string>;
};

type WeblnProvider = {
  enable: () => Promise<void>;
  sendPayment: (invoice: string) => Promise<unknown>;
  keysend?: (options: WeblnKeysendOptions) => Promise<unknown>;
  isEnabled?: () => Promise<boolean>;
  getInfo?: () => Promise<unknown>;
  getBalance?: () => Promise<unknown>;
  on?: (eventName: string, listener: () => void) => void;
  off?: (eventName: string, listener: () => void) => void;
};

const INVOICE_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze(['invoice']);
const INVOICE_AND_KEYSEND_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze([
  'invoice',
  'keysend',
]);

const NEEDS_RECONNECT_PERMISSION_DENIED: BoostPaymentMethodState = Object.freeze({
  status: 'needs_reconnect',
  reason: 'permission_denied',
});

const ERROR_UNKNOWN: BoostPaymentMethodState = Object.freeze({
  status: 'error',
  code: 'unknown',
});

const ERROR_TIMED_OUT: BoostPaymentMethodState = Object.freeze({
  status: 'error',
  code: 'timed_out',
});

const ENABLE_CANCELLED_TEXT = /rejected|declined|denied|cancel/i;
const ENABLE_TIMED_OUT_TEXT = /timeout|timed out/i;

const getRecordValue = (value: unknown, key: string): unknown => {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  return (value as Record<string, unknown>)[key];
};

const isWeblnProvider = (value: unknown): value is WeblnProvider => {
  const enable = getRecordValue(value, 'enable');
  const sendPayment = getRecordValue(value, 'sendPayment');
  const keysend = getRecordValue(value, 'keysend');

  return (
    typeof enable === 'function' &&
    typeof sendPayment === 'function' &&
    (keysend === undefined || typeof keysend === 'function')
  );
};

export const getWeblnProvider = (): WeblnProvider | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const candidate = window.webln;
  return isWeblnProvider(candidate) ? candidate : null;
};

export const ensureWeblnEnabled = async (): Promise<WeblnProvider | null> => {
  const provider = getWeblnProvider();
  if (!provider) {
    return null;
  }
  await provider.enable();
  return provider;
};

export const createWeblnBoostPaymentProvider = (webln: WeblnProvider): BoostPaymentProvider => ({
  payInvoice: async (invoice: string) => {
    return paymentPreimageFromWalletResult(await webln.sendPayment(invoice));
  },
  keysend: async (payment: BoostKeysendPayment) => {
    if (typeof webln.keysend !== 'function') {
      throw new Error('WebLN keysend is not available.');
    }
    await webln.keysend({
      destination: payment.destination,
      amount: payment.amountSats,
      customRecords: payment.customRecords,
    });
  },
});

export const supportsWeblnKeysend = (provider: WeblnProvider): boolean =>
  typeof provider.keysend === 'function';

const readAlias = (info: unknown): string | null => {
  const alias = getRecordValue(getRecordValue(info, 'node'), 'alias');
  if (typeof alias !== 'string') {
    return null;
  }
  const trimmed = alias.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const readPublicKey = (info: unknown): string | null => {
  const pubkey = getRecordValue(getRecordValue(info, 'node'), 'pubkey');
  if (typeof pubkey !== 'string') {
    return null;
  }
  const trimmed = pubkey.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const readMethodNames = (info: unknown): string[] | null => {
  const methods = getRecordValue(info, 'methods');
  if (!Array.isArray(methods)) {
    return null;
  }
  const names: string[] = [];
  for (const item of methods) {
    if (typeof item === 'string') {
      names.push(item);
    }
  }
  return names;
};

const parseBalance = (value: unknown): BoostPaymentBalance | null => {
  const amount = getRecordValue(value, 'balance');
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    return null;
  }
  const currency = getRecordValue(value, 'currency');
  if (currency !== undefined && currency !== 'sats') {
    return null;
  }
  return { amount: Math.floor(amount), unit: 'sat' };
};

const readProviderInfo = async (
  provider: WeblnProvider
): Promise<{ displayName: string | null; methods: string[] | null; publicKey: string | null }> => {
  if (typeof provider.getInfo !== 'function') {
    return { displayName: null, methods: null, publicKey: null };
  }
  try {
    const info = await provider.getInfo();
    return {
      displayName: readAlias(info),
      methods: readMethodNames(info),
      publicKey: readPublicKey(info),
    };
  } catch {
    return { displayName: null, methods: null, publicKey: null };
  }
};

const readProviderBalance = async (
  provider: WeblnProvider,
  methods: readonly string[] | null
): Promise<BoostPaymentBalance | null> => {
  if (typeof provider.getBalance !== 'function') {
    return null;
  }
  if (methods !== null && !methods.includes('getBalance')) {
    return null;
  }
  try {
    return parseBalance(await provider.getBalance());
  } catch {
    return null;
  }
};

const capabilitiesFor = (
  provider: WeblnProvider,
  methods: readonly string[] | null
): readonly BoostPaymentCapability[] => {
  const keysendKnown = methods === null || methods.includes('keysend');
  if (typeof provider.keysend === 'function' && keysendKnown) {
    return INVOICE_AND_KEYSEND_CAPABILITIES;
  }
  return INVOICE_CAPABILITIES;
};

/** Reads the connected wallet. `getInfo` and `getBalance` failures stay on `connected`. */
const readConnectedState = async (provider: WeblnProvider): Promise<BoostPaymentMethodState> => {
  const info = await readProviderInfo(provider);
  const balance = await readProviderBalance(provider, info.methods);
  return {
    status: 'connected',
    displayName: info.displayName,
    capabilities: capabilitiesFor(provider, info.methods),
    balance,
    address: null,
    publicKey: info.publicKey,
  };
};

const readThrownText = (error: unknown): { code: string; message: string } => {
  if (typeof error === 'string') {
    return { code: '', message: error };
  }
  const code = getRecordValue(error, 'code');
  const message = getRecordValue(error, 'message');
  return {
    code: typeof code === 'string' ? code : '',
    message: typeof message === 'string' ? message : '',
  };
};

const isCancelledEnableFailure = (code: string, message: string): boolean => {
  if (code === 'ERR_CANCELED' || message === 'canceled' || message === 'Request aborted') {
    return true;
  }
  return ENABLE_CANCELLED_TEXT.test(code) || ENABLE_CANCELLED_TEXT.test(message);
};

const classifyEnableFailure = (
  error: unknown
): { result: BoostPaymentConnectResult; state: BoostPaymentMethodState } => {
  const { code, message } = readThrownText(error);
  if (isCancelledEnableFailure(code, message)) {
    return {
      result: { outcome: 'not_connected', reason: 'cancelled' },
      state: NEEDS_RECONNECT_PERMISSION_DENIED,
    };
  }
  if (ENABLE_TIMED_OUT_TEXT.test(code) || ENABLE_TIMED_OUT_TEXT.test(message)) {
    return {
      result: { outcome: 'not_connected', reason: 'timed_out' },
      state: ERROR_TIMED_OUT,
    };
  }
  return {
    result: { outcome: 'not_connected', reason: 'failed' },
    state: ERROR_UNKNOWN,
  };
};

const sameBalance = (
  current: BoostPaymentBalance | null,
  next: BoostPaymentBalance | null
): boolean => {
  if (current === null || next === null) {
    return current === next;
  }
  return current.amount === next.amount && current.unit === next.unit;
};

const statesMatch = (current: BoostPaymentMethodState, next: BoostPaymentMethodState): boolean => {
  if (current === next) {
    return true;
  }
  if (
    current.status === 'connected' &&
    next.status === 'connected' &&
    current.displayName === next.displayName &&
    current.capabilities === next.capabilities &&
    current.address === null &&
    next.address === null &&
    current.publicKey === next.publicKey &&
    sameBalance(current.balance, next.balance)
  ) {
    return true;
  }
  if (
    next.status === 'needs_reconnect' &&
    current.status === 'needs_reconnect' &&
    current.reason === 'permission_denied'
  ) {
    return true;
  }
  return current.status === 'error' && next.status === 'error' && current.code === next.code;
};

export const createWeblnPaymentMethodAdapter =
  (): BoostPaymentMethodAdapter<BoostPaymentProvider> => {
    const descriptor = getBoostPaymentMethod('webln');
    if (descriptor === null || descriptor.key !== 'webln') {
      throw new Error('WebLN payment method is missing from the registry.');
    }

    const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING);
    let generation = 0;
    let connectInFlight = false;
    // The extension keeps the site permission. This only hides it until the next connect.
    let suppressed = false;
    let didScheduleProbe = false;
    let accountProvider: WeblnProvider | null = null;
    let accountListener: (() => void) | null = null;

    const writeState = (next: BoostPaymentMethodState) => {
      if (statesMatch(store.getState(), next)) {
        return;
      }
      store.setState(next);
    };

    const probeMayWrite = (capturedGeneration: number): boolean =>
      capturedGeneration === generation && !connectInFlight && !suppressed;

    function detachAccountListener(): void {
      const provider = accountProvider;
      const listener = accountListener;
      if (provider && listener && typeof provider.off === 'function') {
        try {
          provider.off('accountChanged', listener);
        } catch {
          // off can throw after the extension already dropped the listener.
        }
      }
      accountProvider = null;
      accountListener = null;
    }

    function attachAccountListener(provider: WeblnProvider): void {
      if (typeof provider.on !== 'function') {
        return;
      }
      if (accountProvider === provider && accountListener) {
        return;
      }
      detachAccountListener();
      const listener = () => {
        void runProbe();
      };
      try {
        provider.on('accountChanged', listener);
      } catch {
        return;
      }
      accountProvider = provider;
      accountListener = listener;
    }

    async function runProbe(): Promise<void> {
      const capturedGeneration = generation;
      if (typeof window === 'undefined' || suppressed) {
        return;
      }

      const provider = getWeblnProvider();
      if (!provider) {
        if (probeMayWrite(capturedGeneration)) {
          writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
        }
        return;
      }

      if (typeof provider.isEnabled !== 'function') {
        if (!probeMayWrite(capturedGeneration)) {
          return;
        }
        const status = store.getState().status;
        if (status !== 'connected' && status !== 'needs_reconnect') {
          writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
        }
        attachAccountListener(provider);
        return;
      }

      // isEnabled does not open the permission prompt. enable does, so the probe never calls it.
      try {
        const result: unknown = await provider.isEnabled();
        if (!probeMayWrite(capturedGeneration)) {
          return;
        }
        if (result !== true) {
          const status = store.getState().status;
          if (status === 'connected' || status === 'needs_reconnect') {
            writeState(NEEDS_RECONNECT_PERMISSION_DENIED);
          } else {
            writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
          }
          attachAccountListener(provider);
          return;
        }
      } catch {
        if (!probeMayWrite(capturedGeneration)) {
          return;
        }
        writeState(ERROR_UNKNOWN);
        attachAccountListener(provider);
        return;
      }

      const connected = await readConnectedState(provider);
      if (!probeMayWrite(capturedGeneration)) {
        return;
      }
      writeState(connected);
      attachAccountListener(provider);
    }

    const cancelledConnect = (): BoostPaymentConnectResult => {
      writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
      return { outcome: 'not_connected', reason: 'cancelled' };
    };

    const failEnable = (error: unknown): BoostPaymentConnectResult => {
      if (suppressed) {
        return cancelledConnect();
      }
      const failure = classifyEnableFailure(error);
      writeState(failure.state);
      return failure.result;
    };

    const connect = async (): Promise<BoostPaymentConnectResult> => {
      if (connectInFlight) {
        return { outcome: 'in_flight' };
      }

      generation += 1;
      suppressed = false;
      connectInFlight = true;
      store.setState(BOOST_PAYMENT_STATE_CONNECTING);

      try {
        const provider = getWeblnProvider();
        if (!provider) {
          writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
          return { outcome: 'not_connected', reason: 'unavailable' };
        }

        try {
          await provider.enable();
        } catch (error) {
          return failEnable(error);
        }

        if (suppressed) {
          return cancelledConnect();
        }

        try {
          const connected = await readConnectedState(provider);
          if (suppressed) {
            return cancelledConnect();
          }
          writeState(connected);
          attachAccountListener(provider);
          return { outcome: 'connected' };
        } catch {
          if (suppressed) {
            return cancelledConnect();
          }
          writeState(ERROR_UNKNOWN);
          return { outcome: 'not_connected', reason: 'failed' };
        }
      } finally {
        connectInFlight = false;
      }
    };

    const disconnect = (): Promise<void> => {
      suppressed = true;
      detachAccountListener();
      generation += 1;
      store.setState(BOOST_PAYMENT_STATE_NOT_SET_UP);
      return Promise.resolve();
    };

    const getPaymentProvider = async (): Promise<BoostPaymentProvider | null> => {
      if (suppressed) {
        return null;
      }
      if (store.getState().status === 'checking') {
        await runProbe();
      }
      if (suppressed || store.getState().status !== 'connected') {
        return null;
      }

      const provider = getWeblnProvider();
      if (!provider) {
        writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
        return null;
      }

      try {
        await provider.enable();
      } catch (error) {
        failEnable(error);
        return null;
      }

      if (suppressed) {
        writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
        return null;
      }
      return createWeblnBoostPaymentProvider(provider);
    };

    const subscribe = (listener: () => void): (() => void) => {
      const unsubscribe = store.subscribe(listener);
      if (!didScheduleProbe) {
        didScheduleProbe = true;
        queueMicrotask(() => {
          void runProbe();
        });
      }
      return unsubscribe;
    };

    const refresh = async (): Promise<void> => {
      await runProbe();
    };

    return {
      descriptor,
      getState: store.getState,
      subscribe,
      connect,
      disconnect,
      getPaymentProvider,
      refresh,
    };
  };

/** The one adapter the website uses. Do not construct a second one in app code. */
export const weblnPaymentMethodAdapter = createWeblnPaymentMethodAdapter();

declare global {
  interface Window {
    webln?: unknown;
  }
}
