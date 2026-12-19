import { describe, expect, it } from 'vitest';

import {
  anyBoostRailSupported,
  boostFormPreviewLocked,
  boostRailSupportFromFlags,
  isBoostPaymentMethodRailSupported,
  isBoostRailSupported,
  isBoostSupportFlagOn,
} from './boostRailSupport.js';

describe('isBoostSupportFlagOn', () => {
  it('leaves the rail on when the flag is unset, empty, or 1', () => {
    expect(isBoostSupportFlagOn(undefined)).toBe(true);
    expect(isBoostSupportFlagOn(null)).toBe(true);
    expect(isBoostSupportFlagOn('')).toBe(true);
    expect(isBoostSupportFlagOn('1')).toBe(true);
  });

  it('turns the rail off only when the flag is 0', () => {
    expect(isBoostSupportFlagOn('0')).toBe(false);
    expect(isBoostSupportFlagOn(' 0 ')).toBe(false);
  });
});

describe('boostRailSupportFromFlags', () => {
  it('defaults every known rail on', () => {
    expect(boostRailSupportFromFlags({})).toEqual({
      lightning: true,
      paypal_send: true,
      patreon_send: true,
      buymeacoffee_send: true,
    });
  });

  it('turns off only the rails whose flag is 0', () => {
    expect(
      boostRailSupportFromFlags({
        lightning: '0',
        paypal_send: '1',
      })
    ).toEqual({
      lightning: false,
      paypal_send: true,
      patreon_send: true,
      buymeacoffee_send: true,
    });
  });
});

describe('anyBoostRailSupported', () => {
  it('is on when any known rail is on', () => {
    expect(anyBoostRailSupported(boostRailSupportFromFlags({}))).toBe(true);
    expect(
      anyBoostRailSupported(
        boostRailSupportFromFlags({
          lightning: '0',
          paypal_send: '0',
          patreon_send: '0',
        })
      )
    ).toBe(true);
  });

  it('is off only when every known rail is 0', () => {
    expect(
      anyBoostRailSupported(
        boostRailSupportFromFlags({
          lightning: '0',
          paypal_send: '0',
          patreon_send: '0',
          buymeacoffee_send: '0',
        })
      )
    ).toBe(false);
  });
});

describe('isBoostRailSupported', () => {
  it('reads a known rail and rejects an unknown key', () => {
    const support = boostRailSupportFromFlags({ lightning: '0' });
    expect(isBoostRailSupported('lightning', support)).toBe(false);
    expect(isBoostRailSupported('paypal_send', support)).toBe(true);
    expect(isBoostRailSupported('unknown_rail', support)).toBe(false);
  });
});

describe('isBoostPaymentMethodRailSupported', () => {
  it('follows the rail the method pays on', () => {
    const lightningOff = boostRailSupportFromFlags({ lightning: '0' });
    expect(isBoostPaymentMethodRailSupported('webln', lightningOff)).toBe(false);
    expect(isBoostPaymentMethodRailSupported('nwc', lightningOff)).toBe(false);
    expect(isBoostPaymentMethodRailSupported('webln', boostRailSupportFromFlags({}))).toBe(true);
    expect(isBoostPaymentMethodRailSupported('unknown_method', lightningOff)).toBe(false);
  });
});

describe('boostFormPreviewLocked', () => {
  it('locks the preview until the method can pay', () => {
    expect(
      boostFormPreviewLocked({ walletOptional: false, railSupported: true, canPay: false })
    ).toBe(true);
    expect(
      boostFormPreviewLocked({ walletOptional: false, railSupported: true, canPay: true })
    ).toBe(false);
  });

  it('locks the preview when the rail is not supported', () => {
    expect(
      boostFormPreviewLocked({ walletOptional: false, railSupported: false, canPay: false })
    ).toBe(true);
  });

  it('leaves the preview editable when skip-wallet is on', () => {
    expect(
      boostFormPreviewLocked({ walletOptional: true, railSupported: true, canPay: false })
    ).toBe(false);
  });
});
