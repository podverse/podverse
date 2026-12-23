import { describe, expect, it } from 'vitest';

import {
  boostRecipientDetailKinds,
  boostRecipientTypeKind,
  compactBoostRecipientLabel,
} from './boostRecipientDetails.js';

describe('compactBoostRecipientLabel', () => {
  it('uses the name when it is present', () => {
    expect(compactBoostRecipientLabel('Host', 'boost@example.com')).toBe('Host');
  });

  it('uses the address when the name is empty', () => {
    expect(compactBoostRecipientLabel('  ', 'boost@example.com')).toBe('boost@example.com');
    expect(compactBoostRecipientLabel(null, 'boost@example.com')).toBe('boost@example.com');
  });
});

describe('boostRecipientTypeKind', () => {
  it('names lightning address and node, and leaves another type as other', () => {
    expect(boostRecipientTypeKind('lnaddress')).toBe('lightningAddress');
    expect(boostRecipientTypeKind('node')).toBe('node');
    expect(boostRecipientTypeKind('paypal')).toBe('other');
  });
});

describe('boostRecipientDetailKinds', () => {
  it('always includes address and type, and includes fee only when true', () => {
    const base = {
      address: 'boost@example.com',
      normalizedSplit: 100,
      split: 100,
      type: 'lnaddress',
    };
    expect(boostRecipientDetailKinds(base)).toEqual(['address', 'type']);
    expect(boostRecipientDetailKinds({ ...base, fee: false })).toEqual(['address', 'type']);
    expect(boostRecipientDetailKinds({ ...base, fee: true })).toEqual(['address', 'type', 'fee']);
  });

  it('omits empty custom key and custom value, and includes them when present', () => {
    expect(
      boostRecipientDetailKinds({
        address: '02ab',
        customKey: '  ',
        customValue: null,
        normalizedSplit: 40,
        split: 40,
        type: 'node',
      })
    ).toEqual(['address', 'type']);
    expect(
      boostRecipientDetailKinds({
        address: '02ab',
        customKey: '696969',
        customValue: 'podverse',
        fee: true,
        normalizedSplit: 40,
        split: 40,
        type: 'node',
      })
    ).toEqual(['address', 'type', 'fee', 'customKey', 'customValue']);
  });

  it('includes stored split when it differs from the normalized percent', () => {
    expect(
      boostRecipientDetailKinds({
        address: 'boost@example.com',
        normalizedSplit: 60,
        split: 5,
        type: 'lnaddress',
      })
    ).toEqual(['address', 'type', 'split']);
  });
});
