import { describe, expect, it } from 'vitest';

import {
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  type BoostPaymentConnectResult,
  type BoostPaymentMethodAdapter,
  type BoostPaymentMethodDescriptor,
  type BoostPaymentMethodState,
  createBoostPaymentMethodStateStore,
  filterBoostPaymentMethods,
} from './boostPaymentMethods.js';
import {
  buildBoostPaymentMethodRow,
  parseBoostPaymentMethodPreferences,
  pickBoostPaymentMethod,
  preferredBoostPaymentMethodKey,
  serializeBoostPaymentMethodPreferences,
  withPreferredBoostPaymentMethod,
} from './boostPaymentMethodSelection.js';

const CONNECTED: BoostPaymentMethodState = {
  status: 'connected',
  displayName: 'Wallet',
  capabilities: ['invoice', 'keysend'],
  balance: null,
  address: null,
  publicKey: null,
};

const statesOf =
  (states: Record<string, BoostPaymentMethodState>) =>
  (key: string): BoostPaymentMethodState =>
    states[key] ?? BOOST_PAYMENT_STATE_NOT_SET_UP;

describe('pickBoostPaymentMethod', () => {
  const options = ['webln', 'nwc'];

  it('keeps a remembered method while it is not set up', () => {
    expect(
      pickBoostPaymentMethod({
        options,
        stateOf: statesOf({ webln: CONNECTED }),
        preferredKey: 'nwc',
      })
    ).toBe('nwc');
  });

  it('skips a remembered method this runtime cannot set up', () => {
    expect(
      pickBoostPaymentMethod({
        options,
        stateOf: statesOf({ webln: BOOST_PAYMENT_STATE_UNAVAILABLE_HERE }),
        preferredKey: 'webln',
      })
    ).toBe('nwc');
  });

  it('picks the first connected method when nothing is remembered', () => {
    expect(
      pickBoostPaymentMethod({ options, stateOf: statesOf({ nwc: CONNECTED }), preferredKey: null })
    ).toBe('nwc');
  });

  it('picks the first method when none is connected', () => {
    expect(pickBoostPaymentMethod({ options, stateOf: statesOf({}), preferredKey: null })).toBe(
      'webln'
    );
  });

  it('ignores a remembered key that is not an option', () => {
    expect(
      pickBoostPaymentMethod({
        options,
        stateOf: statesOf({ nwc: CONNECTED }),
        preferredKey: 'alby',
      })
    ).toBe('nwc');
  });

  it('is null with no options', () => {
    expect(
      pickBoostPaymentMethod({ options: [], stateOf: statesOf({}), preferredKey: 'nwc' })
    ).toBe(null);
  });
});

describe('buildBoostPaymentMethodRow', () => {
  const methods: BoostPaymentMethodDescriptor<string>[] = [
    { key: 'a', rail: 'lightning', labelKey: 'a.label', surfaces: ['web'], capabilities: [] },
    { key: 'b', rail: 'lightning', labelKey: 'b.label', surfaces: ['web'], capabilities: [] },
    { key: 'c', rail: 'lightning', labelKey: 'c.label', surfaces: ['web'], capabilities: [] },
  ];

  it('leaves out unavailable methods, keeps list order, and selects the picked chip', () => {
    const row = buildBoostPaymentMethodRow({
      methods,
      stateOf: statesOf({ a: BOOST_PAYMENT_STATE_UNAVAILABLE_HERE, c: CONNECTED }),
      preferredKey: null,
    });
    expect(row.chips.map((chip) => chip.key)).toEqual(['b', 'c']);
    expect(row.selectedKey).toBe('c');
    expect(row.selected).toBe(row.chips[1]);
    expect(row.selected?.display.canPay).toBe(true);
  });
});

describe('boost payment method preferences', () => {
  it.each([null, 'not json', '[]', '42', '{"lightning":1,"paypal_send":null}'])(
    'parses %j to an empty object',
    (raw) => {
      expect(parseBoostPaymentMethodPreferences(raw)).toEqual({});
    }
  );

  it('drops keys and values outside the token pattern', () => {
    const prefs = parseBoostPaymentMethodPreferences(
      '{"__proto__":"nwc","Lightning":"nwc","lightning":"NWC!","paypal_send":"paypal_checkout"}'
    );
    expect(prefs).toEqual({ paypal_send: 'paypal_checkout' });
    expect(Object.getPrototypeOf(prefs)).toBe(Object.prototype);
  });

  it('round-trips through serialize and parse', () => {
    const prefs = { lightning: 'nwc', paypal_send: 'paypal_checkout' };
    expect(
      parseBoostPaymentMethodPreferences(serializeBoostPaymentMethodPreferences(prefs))
    ).toEqual(prefs);
  });

  it('reads only own entries and writes a new object', () => {
    const prefs = parseBoostPaymentMethodPreferences('{"lightning":"webln"}');
    const next = withPreferredBoostPaymentMethod(prefs, 'lightning', 'nwc');
    expect(prefs).toEqual({ lightning: 'webln' });
    expect(preferredBoostPaymentMethodKey(next, 'lightning')).toBe('nwc');
    expect(preferredBoostPaymentMethodKey(next, 'constructor')).toBeNull();
    expect(preferredBoostPaymentMethodKey(next, 'paypal_send')).toBeNull();
  });
});

describe('later rails fit the model', () => {
  type LaterMethodKey = 'paypal_checkout' | 'ethereum_injected' | 'walletconnect';
  const paypalCheckout: BoostPaymentMethodDescriptor<'paypal_checkout'> = {
    key: 'paypal_checkout',
    rail: 'paypal_send',
    labelKey: 'value.payment_methods.paypal_checkout.label',
    surfaces: ['web', 'mobile'],
    capabilities: [],
  };
  const laterMethods: BoostPaymentMethodDescriptor<LaterMethodKey>[] = [
    paypalCheckout,
    {
      key: 'ethereum_injected',
      rail: 'stablecoin_send',
      labelKey: 'value.payment_methods.ethereum_injected.label',
      surfaces: ['web'],
      capabilities: [],
    },
    {
      key: 'walletconnect',
      rail: 'stablecoin_send',
      labelKey: 'value.payment_methods.walletconnect.label',
      surfaces: ['mobile'],
      capabilities: [],
    },
  ];

  it('filters, picks, and builds a row per rail and surface', () => {
    const webStablecoin = filterBoostPaymentMethods(laterMethods, 'stablecoin_send', 'web');
    const mobileStablecoin = filterBoostPaymentMethods(laterMethods, 'stablecoin_send', 'mobile');
    expect(webStablecoin.map((m) => m.key)).toEqual(['ethereum_injected']);
    expect(mobileStablecoin.map((m) => m.key)).toEqual(['walletconnect']);

    const stateOf = (key: LaterMethodKey): BoostPaymentMethodState =>
      key === 'walletconnect' ? { status: 'needs_reconnect', reason: 'expired' } : CONNECTED;
    expect(
      pickBoostPaymentMethod({
        options: mobileStablecoin.map((m) => m.key),
        stateOf,
        preferredKey: null,
      })
    ).toBe('walletconnect');

    const paypalRow = buildBoostPaymentMethodRow({
      methods: filterBoostPaymentMethods(laterMethods, 'paypal_send', 'mobile'),
      stateOf,
      preferredKey: 'paypal_checkout',
    });
    expect(paypalRow.selectedKey).toBe('paypal_checkout');
    expect(paypalRow.selected?.display.canPay).toBe(true);
  });

  it('types an adapter over a non-lightning provider', async () => {
    type PayPalProvider = { createOrder: () => Promise<string> };
    const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_NOT_SET_UP);
    const adapter: BoostPaymentMethodAdapter<PayPalProvider, 'paypal_checkout'> = {
      descriptor: paypalCheckout,
      getState: store.getState,
      subscribe: store.subscribe,
      connect: async (): Promise<BoostPaymentConnectResult> => {
        store.setState(CONNECTED);
        return { outcome: 'connected' };
      },
      disconnect: async () => {
        store.setState(BOOST_PAYMENT_STATE_NOT_SET_UP);
      },
      getPaymentProvider: async () =>
        store.getState().status === 'connected' ? { createOrder: async () => 'order-1' } : null,
    };

    expect(await adapter.getPaymentProvider()).toBeNull();
    expect(await adapter.connect()).toEqual({ outcome: 'connected' });
    expect(await (await adapter.getPaymentProvider())?.createOrder()).toBe('order-1');
    await adapter.disconnect();
    expect(adapter.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
  });
});
