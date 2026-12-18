import { describe, expect, it, vi } from 'vitest';

import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_CONNECTING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  BOOST_PAYMENT_STATE_UNAVAILABLE_HERE,
  type BoostPaymentCapability,
  type BoostPaymentMethodDisplay,
  boostPaymentMethodDisplay,
  boostPaymentMethodsForRail,
  type BoostPaymentMethodState,
  createBoostPaymentMethodStateStore,
  lightningKeysendWarningApplies,
} from './boostPaymentMethods.js';

const connected = (capabilities: readonly BoostPaymentCapability[]): BoostPaymentMethodState => ({
  status: 'connected',
  displayName: null,
  capabilities,
  balance: null,
  address: null,
  publicKey: null,
});

describe('boostPaymentMethodsForRail', () => {
  it('lists NWC on mobile and WebLN alone on the website', () => {
    expect(boostPaymentMethodsForRail('lightning', 'mobile').map((m) => m.key)).toEqual(['nwc']);
    expect(boostPaymentMethodsForRail('lightning', 'web').map((m) => m.key)).toEqual(['webln']);
  });

  it('has no methods for PayPal on either surface', () => {
    expect(boostPaymentMethodsForRail('paypal_send', 'web')).toEqual([]);
    expect(boostPaymentMethodsForRail('paypal_send', 'mobile')).toEqual([]);
  });
});

describe('boostPaymentMethodDisplay', () => {
  const rows: [BoostPaymentMethodState, BoostPaymentMethodDisplay][] = [
    [BOOST_PAYMENT_STATE_CHECKING, { tone: 'pending', action: null, canPay: false }],
    [BOOST_PAYMENT_STATE_CONNECTING, { tone: 'pending', action: null, canPay: false }],
    [BOOST_PAYMENT_STATE_UNAVAILABLE_HERE, { tone: 'unavailable', action: null, canPay: false }],
    [BOOST_PAYMENT_STATE_NOT_SET_UP, { tone: 'not_connected', action: 'set_up', canPay: false }],
    [
      { status: 'error', code: 'unreachable' },
      { tone: 'not_connected', action: 'set_up', canPay: false },
    ],
    [
      { status: 'needs_reconnect', reason: 'revoked' },
      { tone: 'reconnect', action: 'reconnect', canPay: false },
    ],
    [connected(['invoice', 'keysend']), { tone: 'connected', action: null, canPay: true }],
  ];

  it.each(rows)('maps %j', (state, display) => {
    expect(boostPaymentMethodDisplay(state)).toEqual(display);
  });
});

describe('lightningKeysendWarningApplies', () => {
  it('warns when a connected wallet cannot keysend to a node recipient', () => {
    expect(
      lightningKeysendWarningApplies({
        state: connected(['invoice']),
        recipientTypes: ['lnaddress', 'node'],
      })
    ).toBe(true);
  });

  it.each([
    { state: connected(['invoice', 'keysend']), recipientTypes: ['node'] },
    { state: connected(['invoice']), recipientTypes: ['lnaddress'] },
    { state: BOOST_PAYMENT_STATE_NOT_SET_UP, recipientTypes: ['node'] },
  ])('does not warn for %j', (input) => {
    expect(lightningKeysendWarningApplies(input)).toBe(false);
  });
});

describe('createBoostPaymentMethodStateStore', () => {
  it('returns the same reference until the state changes', () => {
    const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING);
    expect(store.getState()).toBe(store.getState());
    store.setState(BOOST_PAYMENT_STATE_NOT_SET_UP);
    expect(store.getState()).toBe(BOOST_PAYMENT_STATE_NOT_SET_UP);
  });

  it('does not notify for the current reference and stops after unsubscribe', () => {
    const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.setState(BOOST_PAYMENT_STATE_CHECKING);
    expect(listener).not.toHaveBeenCalled();
    store.setState(BOOST_PAYMENT_STATE_CONNECTING);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.setState(BOOST_PAYMENT_STATE_NOT_SET_UP);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('still calls the next listener when one unsubscribes during notification', () => {
    const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING);
    const calls: string[] = [];
    const unsubscribeFirst = store.subscribe(() => {
      calls.push('first');
      unsubscribeFirst();
    });
    store.subscribe(() => calls.push('second'));
    store.setState(BOOST_PAYMENT_STATE_NOT_SET_UP);
    store.setState(BOOST_PAYMENT_STATE_CONNECTING);
    expect(calls).toEqual(['first', 'second', 'second']);
  });
});
