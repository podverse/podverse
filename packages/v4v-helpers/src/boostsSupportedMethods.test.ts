import { describe, expect, it } from 'vitest';

import { boostsSupportedMethods, boostsSupportedMethodsText } from './boostsSupportedMethods.js';

describe('boostsSupportedMethods', () => {
  it('lists NWC on the phone and WebLN on the website', () => {
    expect(boostsSupportedMethods('mobile').map((method) => method.methodLabelKey)).toEqual([
      'value.payment_methods.nwc.label',
    ]);
    expect(boostsSupportedMethods('web').map((method) => method.methodLabelKey)).toEqual([
      'value.payment_methods.webln.label',
    ]);
  });

  it('names the rail and the method', () => {
    expect(
      boostsSupportedMethodsText('mobile', (key) => {
        if (key === 'value.types.lightning.label') {
          return 'Bitcoin Lightning';
        }
        if (key === 'value.payment_methods.nwc.label') {
          return 'NWC';
        }
        return key;
      })
    ).toBe('Bitcoin Lightning (NWC)');
  });
});
