import { describe, expect, it } from 'vitest';

import { nwcConnectGateView } from './nwcConnectGate';

describe('nwcConnectGateView', () => {
  it('keeps disconnect when a wallet is connected and the Yes is stale', () => {
    expect(
      nwcConnectGateView({
        agreementReady: true,
        choice: 'stale_acceptance',
        connected: true,
      })
    ).toBe('disconnect');
  });

  it('refuses a new connect until the current agreement is accepted', () => {
    expect(
      nwcConnectGateView({
        agreementReady: true,
        choice: 'undecided',
        connected: false,
      })
    ).toBe('agreement');
    expect(
      nwcConnectGateView({
        agreementReady: true,
        choice: 'opted_out',
        connected: false,
      })
    ).toBe('agreement');
    expect(
      nwcConnectGateView({
        agreementReady: true,
        choice: 'stale_acceptance',
        connected: false,
      })
    ).toBe('agreement');
  });

  it('allows setup after a current Yes', () => {
    expect(
      nwcConnectGateView({
        agreementReady: true,
        choice: 'allowed',
        connected: false,
      })
    ).toBe('setup');
  });

  it('waits while the agreement choice is still loading', () => {
    expect(
      nwcConnectGateView({
        agreementReady: false,
        choice: null,
        connected: false,
      })
    ).toBe('loading');
  });
});
