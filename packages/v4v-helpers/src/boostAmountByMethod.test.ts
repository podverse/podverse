import { describe, expect, it } from 'vitest';

import {
  BOOST_AMOUNT_DEFAULT,
  boostAmountForMethod,
  boostAmountStorageKey,
  parseBoostAmountByMethod,
  parseRememberedBoostAmount,
  serializeBoostAmountByMethod,
  withBoostAmountForMethod,
} from './boostAmountByMethod.js';

describe('boostAmountStorageKey', () => {
  it('joins a rail and a method', () => {
    expect(boostAmountStorageKey('lightning', 'nwc')).toBe('lightning:nwc');
    expect(boostAmountStorageKey('donate-app-lightning', 'webln')).toBe(
      'donate-app-lightning:webln'
    );
  });

  it('rejects a key that is not a token pair', () => {
    expect(boostAmountStorageKey('Lightning', 'nwc')).toBeNull();
    expect(boostAmountStorageKey('lightning', '')).toBeNull();
  });
});

describe('parseBoostAmountByMethod', () => {
  it.each([null, '[]', 'nope', '{"lightning:nwc":0}', '{"lightning":"21"}'])(
    'reads %j as an empty map',
    (raw) => {
      expect(parseBoostAmountByMethod(raw)).toEqual({});
    }
  );

  it('keeps a valid amount for each method', () => {
    const amounts = parseBoostAmountByMethod('{"lightning:nwc":"21","lightning:webln":"100"}');
    expect(amounts).toEqual({ 'lightning:nwc': '21', 'lightning:webln': '100' });
    expect(parseBoostAmountByMethod(serializeBoostAmountByMethod(amounts))).toEqual(amounts);
  });
});

describe('boostAmountForMethod', () => {
  const amounts = parseBoostAmountByMethod('{"lightning:nwc":"21","lightning:webln":"100"}');

  it('returns the amount stored for that method', () => {
    expect(boostAmountForMethod(amounts, 'lightning', 'nwc')).toBe('21');
    expect(boostAmountForMethod(amounts, 'lightning', 'webln')).toBe('100');
  });

  it('starts a method with nothing stored at 1', () => {
    expect(boostAmountForMethod(amounts, 'lightning', 'later')).toBe(BOOST_AMOUNT_DEFAULT);
    expect(boostAmountForMethod(amounts, 'lightning', null)).toBe(BOOST_AMOUNT_DEFAULT);
  });
});

describe('withBoostAmountForMethod', () => {
  it('writes one method without changing another', () => {
    const previous = withBoostAmountForMethod({}, 'lightning', 'nwc', '21');
    const next = withBoostAmountForMethod(previous, 'lightning', 'webln', '100');
    expect(next).toEqual({ 'lightning:nwc': '21', 'lightning:webln': '100' });
    expect(previous).toEqual({ 'lightning:nwc': '21' });
  });

  it('leaves the map unchanged when the amount is not a positive whole number', () => {
    const previous = { 'lightning:nwc': '21' };
    expect(withBoostAmountForMethod(previous, 'lightning', 'nwc', '')).toBe(previous);
    expect(withBoostAmountForMethod(previous, 'lightning', 'nwc', '0')).toBe(previous);
    expect(parseRememberedBoostAmount('21')).toBe('21');
  });
});
