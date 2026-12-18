import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
} from '@podverse/v4v-helpers';

import {
  createWeblnBoostPaymentProvider,
  createWeblnPaymentMethodAdapter,
  ensureWeblnEnabled,
  weblnPaymentMethodAdapter,
} from './webln';

const defer = <T>(): { promise: Promise<T>; resolve: (value: T) => void } => {
  let resolvePromise: (value: T) => void = () => {};
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve;
  });
  return {
    promise,
    resolve: (value) => {
      resolvePromise(value);
    },
  };
};

const requireListener = (listener: (() => void) | undefined): (() => void) => {
  if (!listener) {
    throw new Error('accountChanged listener was not registered');
  }
  return listener;
};

afterEach(() => {
  Reflect.deleteProperty(window, 'webln');
});

describe('createWeblnPaymentMethodAdapter', () => {
  it('starts on the shared checking state before subscribe', () => {
    const enable = vi.fn(async () => {});
    window.webln = {
      enable,
      sendPayment: async () => {},
      isEnabled: async () => true,
    };

    const adapter = createWeblnPaymentMethodAdapter();

    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_CHECKING);
    expect(enable).not.toHaveBeenCalled();
  });

  it.each(['absent', 'invalid'] as const)('reports not set up when WebLN is %s', async (kind) => {
    const enable = vi.fn(async () => {});
    if (kind === 'invalid') {
      window.webln = { enable, sendPayment: async () => {}, keysend: false };
    }

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});

    await vi.waitFor(() => {
      expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
    });
    await expect(adapter.connect()).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'unavailable',
    });
    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
    expect(enable).not.toHaveBeenCalled();
    await expect(adapter.getPaymentProvider()).resolves.toBeNull();
    expect(enable).not.toHaveBeenCalled();
  });

  it('reads a connected wallet without opening the permission prompt', async () => {
    const enable = vi.fn(async () => {});
    window.webln = {
      enable,
      sendPayment: async () => {},
      keysend: async () => {},
      isEnabled: async () => true,
      getInfo: async () => ({
        node: { alias: 'Node', pubkey: '02abc' },
        methods: ['sendPayment', 'keysend', 'getBalance'],
      }),
      getBalance: async () => ({ balance: 10.9 }),
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});

    await vi.waitFor(() => {
      expect(adapter.getState()).toEqual({
        status: 'connected',
        displayName: 'Node',
        capabilities: ['invoice', 'keysend'],
        balance: { amount: 10, unit: 'sat' },
        address: null,
        publicKey: '02abc',
      });
    });
    expect(enable).not.toHaveBeenCalled();
  });

  it.each(['false', 'missing'] as const)('is not set up when isEnabled is %s', async (mode) => {
    const enable = vi.fn(async () => {});
    window.webln = {
      enable,
      sendPayment: async () => {},
      ...(mode === 'false' ? { isEnabled: async () => false } : {}),
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});

    await vi.waitFor(() => {
      expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
    });
    expect(enable).not.toHaveBeenCalled();
  });

  it('keeps a connection without isEnabled when the account changes', async () => {
    const enable = vi.fn(async () => {});
    let listener: (() => void) | undefined;
    const on = vi.fn((_eventName: string, next: () => void) => {
      listener = next;
    });
    window.webln = {
      enable,
      sendPayment: async () => {},
      on,
    };

    const adapter = createWeblnPaymentMethodAdapter();
    await expect(adapter.connect()).resolves.toEqual({ outcome: 'connected' });
    const accountListener = requireListener(listener);
    expect(on).toHaveBeenCalledWith('accountChanged', accountListener);

    accountListener();
    await vi.waitFor(async () => {
      await Promise.resolve();
      expect(adapter.getState().status).toBe('connected');
      expect(enable).toHaveBeenCalledTimes(1);
    });
  });

  it('asks to reconnect when a later check loses permission', async () => {
    let enabled = true;
    let listener: (() => void) | undefined;
    const enable = vi.fn(async () => {});
    const on = vi.fn((_eventName: string, next: () => void) => {
      listener = next;
    });
    window.webln = {
      enable,
      sendPayment: async () => {},
      keysend: async () => {},
      isEnabled: async () => enabled,
      getInfo: async () => ({
        node: { alias: 'Node' },
        methods: ['sendPayment', 'keysend', 'getBalance'],
      }),
      getBalance: async () => ({ balance: 1 }),
      on,
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});
    await vi.waitFor(() => {
      expect(adapter.getState().status).toBe('connected');
    });

    enabled = false;
    const accountListener = requireListener(listener);
    expect(on).toHaveBeenCalledWith('accountChanged', accountListener);
    accountListener();
    await vi.waitFor(() => {
      expect(adapter.getState()).toEqual({
        status: 'needs_reconnect',
        reason: 'permission_denied',
      });
    });
    expect(enable).not.toHaveBeenCalled();
  });

  it('resolves a second connect as in flight until enable finishes', async () => {
    const enableGate = defer<void>();
    const enable = vi.fn(() => enableGate.promise);
    window.webln = {
      enable,
      sendPayment: async () => {},
      getInfo: async () => ({ node: { alias: 'Node' } }),
    };

    const adapter = createWeblnPaymentMethodAdapter();
    const first = adapter.connect();
    await vi.waitFor(() => {
      expect(enable).toHaveBeenCalledTimes(1);
    });

    await expect(adapter.connect()).resolves.toEqual({ outcome: 'in_flight' });
    expect(enable).toHaveBeenCalledTimes(1);

    enableGate.resolve();
    await expect(first).resolves.toEqual({ outcome: 'connected' });
  });

  it('treats a rejected permission prompt as a cancelled reconnect', async () => {
    window.webln = {
      enable: vi.fn(async () => {
        throw new Error('User rejected');
      }),
      sendPayment: async () => {},
    };

    const adapter = createWeblnPaymentMethodAdapter();
    await expect(adapter.connect()).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'cancelled',
    });
    expect(adapter.getState()).toEqual({
      status: 'needs_reconnect',
      reason: 'permission_denied',
    });
  });

  it('treats an unknown enable failure as an error', async () => {
    window.webln = {
      enable: vi.fn(async () => {
        throw new Error('nope');
      }),
      sendPayment: async () => {},
    };

    const adapter = createWeblnPaymentMethodAdapter();
    await expect(adapter.connect()).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'failed',
    });
    expect(adapter.getState()).toEqual({ status: 'error', code: 'unknown' });
  });

  it('cancels a connect that is disconnected before enable finishes', async () => {
    const enableGate = defer<void>();
    const enable = vi.fn(() => enableGate.promise);
    window.webln = {
      enable,
      sendPayment: async () => {},
      getInfo: async () => ({ node: { alias: 'Node' } }),
    };

    const adapter = createWeblnPaymentMethodAdapter();
    const pending = adapter.connect();
    await vi.waitFor(() => {
      expect(enable).toHaveBeenCalledTimes(1);
    });
    await adapter.disconnect();
    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);

    enableGate.resolve();
    await expect(pending).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'cancelled',
    });
    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
  });

  it('ignores a probe that resolves after connect has already connected', async () => {
    const enabledGate = defer<boolean>();
    const isEnabled = vi.fn(() => enabledGate.promise);
    window.webln = {
      enable: vi.fn(async () => {}),
      sendPayment: async () => {},
      isEnabled,
      getInfo: async () => ({ node: { alias: 'Node' }, methods: ['sendPayment'] }),
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});
    await vi.waitFor(() => {
      expect(isEnabled).toHaveBeenCalledTimes(1);
    });

    await expect(adapter.connect()).resolves.toEqual({ outcome: 'connected' });
    enabledGate.resolve(false);
    await vi.waitFor(async () => {
      await Promise.resolve();
      expect(adapter.getState().status).toBe('connected');
    });
  });

  it('drops the account listener on disconnect', async () => {
    const isEnabled = vi.fn(async () => true);
    let listener: (() => void) | undefined;
    const off = vi.fn();
    const on = vi.fn((_eventName: string, next: () => void) => {
      listener = next;
    });
    window.webln = {
      enable: vi.fn(async () => {}),
      sendPayment: async () => {},
      keysend: async () => {},
      isEnabled,
      getInfo: async () => ({ node: { alias: 'Node' }, methods: ['keysend'] }),
      on,
      off,
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});
    await vi.waitFor(() => {
      expect(adapter.getState().status).toBe('connected');
    });

    const accountListener = requireListener(listener);
    expect(on).toHaveBeenCalledWith('accountChanged', accountListener);
    await adapter.disconnect();
    expect(off).toHaveBeenCalledWith('accountChanged', accountListener);
    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);

    const callsBefore = isEnabled.mock.calls.length;
    accountListener();
    await vi.waitFor(async () => {
      await Promise.resolve();
      expect(isEnabled).toHaveBeenCalledTimes(callsBefore);
    });
  });

  it('returns a payment provider only while connected', async () => {
    const enable = vi.fn(async () => {});
    const sendPayment = vi.fn(async (_invoice: string) => ({ preimage: 'ignored' }));
    const keysend = vi.fn(
      async (_payment: {
        destination: string;
        amount: number;
        customRecords?: Record<string, string>;
      }) => {}
    );
    const customRecords = { '7629169': 'boost' };

    window.webln = {
      enable,
      sendPayment,
      keysend,
      isEnabled: async () => false,
    };
    const unavailable = createWeblnPaymentMethodAdapter();
    unavailable.subscribe(() => {});
    await vi.waitFor(() => {
      expect(unavailable.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
    });
    await expect(unavailable.getPaymentProvider()).resolves.toBeNull();
    expect(enable).not.toHaveBeenCalled();

    window.webln = {
      enable,
      sendPayment,
      keysend,
      isEnabled: async () => true,
      getInfo: async () => ({
        node: { alias: 'Node' },
        methods: ['sendPayment', 'keysend', 'getBalance'],
      }),
      getBalance: async () => ({ balance: 4 }),
    };
    const connected = createWeblnPaymentMethodAdapter();
    connected.subscribe(() => {});
    await vi.waitFor(() => {
      expect(connected.getState().status).toBe('connected');
    });
    expect(enable).not.toHaveBeenCalled();

    const provider = await connected.getPaymentProvider();
    expect(enable).toHaveBeenCalledTimes(1);
    if (!provider) {
      throw new Error('expected a payment provider');
    }
    await expect(provider.payInvoice('lnbc1invoice')).resolves.toBe('ignored');
    expect(sendPayment).toHaveBeenCalledWith('lnbc1invoice');
    await provider.keysend({
      destination: '02abc',
      amountSats: 25,
      customRecords,
    });
    expect(keysend).toHaveBeenCalledWith({
      destination: '02abc',
      amount: 25,
      customRecords,
    });
    expect(keysend.mock.calls[0]?.[0].customRecords).toBe(customRecords);

    enable.mockRejectedValueOnce(new Error('User rejected'));
    await expect(connected.getPaymentProvider()).resolves.toBeNull();
    expect(connected.getState()).toEqual({
      status: 'needs_reconnect',
      reason: 'permission_denied',
    });
  });

  it.each([
    ['EUR', { balance: 3, currency: 'EUR' }],
    ['negative', { balance: -1 }],
  ] as const)(
    'stays connected with no balance when getBalance returns %s',
    async (_label, balance) => {
      window.webln = {
        enable: vi.fn(async () => {}),
        sendPayment: async () => {},
        keysend: async () => {},
        isEnabled: async () => true,
        getInfo: async () => ({
          node: { alias: 'Node' },
          methods: ['sendPayment', 'keysend', 'getBalance'],
        }),
        getBalance: async () => balance,
      };

      const adapter = createWeblnPaymentMethodAdapter();
      adapter.subscribe(() => {});
      await vi.waitFor(() => {
        expect(adapter.getState()).toEqual({
          status: 'connected',
          displayName: 'Node',
          capabilities: ['invoice', 'keysend'],
          balance: null,
          address: null,
          publicKey: null,
        });
      });
    }
  );

  it('stays connected with no display name when getInfo throws', async () => {
    const enable = vi.fn(async () => {});
    window.webln = {
      enable,
      sendPayment: async () => {},
      keysend: async () => {},
      isEnabled: async () => true,
      getInfo: async () => {
        throw new Error('info failed');
      },
    };

    const adapter = createWeblnPaymentMethodAdapter();
    adapter.subscribe(() => {});
    await vi.waitFor(() => {
      expect(adapter.getState()).toEqual({
        status: 'connected',
        displayName: null,
        capabilities: ['invoice', 'keysend'],
        balance: null,
        address: null,
        publicKey: null,
      });
    });
    expect(enable).not.toHaveBeenCalled();
  });

  it('offers invoice only when keysend is missing or not listed', async () => {
    window.webln = {
      enable: async () => {},
      sendPayment: async () => {},
      isEnabled: async () => true,
      getInfo: async () => ({
        node: { alias: 'Node' },
        methods: ['sendPayment', 'keysend'],
      }),
    };
    const withoutKeysend = createWeblnPaymentMethodAdapter();
    withoutKeysend.subscribe(() => {});
    await vi.waitFor(() => {
      expect(withoutKeysend.getState()).toMatchObject({
        status: 'connected',
        capabilities: ['invoice'],
      });
    });

    window.webln = {
      enable: async () => {},
      sendPayment: async () => {},
      keysend: async () => {},
      isEnabled: async () => true,
      getInfo: async () => ({
        node: { alias: 'Node' },
        methods: ['sendPayment'],
      }),
    };
    const unlistedKeysend = createWeblnPaymentMethodAdapter();
    unlistedKeysend.subscribe(() => {});
    await vi.waitFor(() => {
      expect(unlistedKeysend.getState()).toMatchObject({
        status: 'connected',
        capabilities: ['invoice'],
      });
    });

    const paymentProvider = createWeblnBoostPaymentProvider({
      enable: async () => {},
      sendPayment: async () => {},
    });
    const error = await paymentProvider
      .keysend({ destination: '02abc', amountSats: 1 })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      expect(error.message).toBe('WebLN keysend is not available.');
    }
  });
});

describe('createWeblnBoostPaymentProvider', () => {
  it('returns an empty preimage when sendPayment omits one', async () => {
    const provider = createWeblnBoostPaymentProvider({
      enable: async () => {},
      sendPayment: async () => ({}),
    });
    await expect(provider.payInvoice('lnbc1invoice')).resolves.toBe('');
  });
});

describe('ensureWeblnEnabled', () => {
  it('keeps the existing enable behavior and does not touch the adapter store', async () => {
    await expect(ensureWeblnEnabled()).resolves.toBeNull();

    const enable = vi.fn(async () => {});
    const provider = { enable, sendPayment: async () => {} };
    window.webln = provider;
    await expect(ensureWeblnEnabled()).resolves.toBe(provider);
    expect(enable).toHaveBeenCalledTimes(1);

    enable.mockRejectedValueOnce(new Error('nope'));
    await expect(ensureWeblnEnabled()).rejects.toThrow('nope');

    expect(weblnPaymentMethodAdapter.getState()).toBe(BOOST_PAYMENT_STATE_CHECKING);
  });
});
