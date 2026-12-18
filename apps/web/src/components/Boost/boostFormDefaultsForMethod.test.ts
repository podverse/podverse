import { describe, expect, it } from 'vitest';

import {
  boostFormDefaultsLoadKey,
  readBoostFormDefaultsForMethod,
  withBoostFormDefaultsForMethod,
} from './boostFormDefaultsForMethod';

describe('readBoostFormDefaultsForMethod', () => {
  it('reads a rail-only cookie until a method writes its own amounts', () => {
    const defaults = {
      lightning: { totalAmountToCreator: 21, totalAmountToApp: 0, yourName: 'Ada' },
    };
    expect(readBoostFormDefaultsForMethod(defaults, 'lightning', 'webln')).toEqual({
      totalAmountToCreator: 21,
      totalAmountToApp: 0,
      yourName: 'Ada',
    });
  });

  it('keeps a separate amount for each payment method', () => {
    const defaults = withBoostFormDefaultsForMethod(
      withBoostFormDefaultsForMethod({}, 'lightning', 'webln', {
        totalAmountToCreator: 21,
        totalAmountToApp: 0,
        yourName: 'Ada',
      }),
      'lightning',
      'nwc',
      { totalAmountToCreator: 100, totalAmountToApp: 0, yourName: 'Ada' }
    );
    expect(
      readBoostFormDefaultsForMethod(defaults, 'lightning', 'webln').totalAmountToCreator
    ).toBe(21);
    expect(readBoostFormDefaultsForMethod(defaults, 'lightning', 'nwc').totalAmountToCreator).toBe(
      100
    );
    expect(
      readBoostFormDefaultsForMethod(defaults, 'lightning', 'later').totalAmountToCreator
    ).toBe(1);
  });

  it('keeps donate-app amounts apart from creator lightning amounts', () => {
    const defaults = withBoostFormDefaultsForMethod({}, 'donate-app-lightning', 'webln', {
      totalAmountToCreator: 0,
      totalAmountToApp: 50,
      yourName: '',
    });
    expect(
      readBoostFormDefaultsForMethod(defaults, 'donate-app-lightning', 'webln').totalAmountToApp
    ).toBe(50);
    expect(
      readBoostFormDefaultsForMethod(defaults, 'lightning', 'webln').totalAmountToCreator
    ).toBe(1);
  });
});

describe('boostFormDefaultsLoadKey', () => {
  it('changes when the payment method changes', () => {
    expect(boostFormDefaultsLoadKey('lightning', 'webln')).not.toBe(
      boostFormDefaultsLoadKey('lightning', 'nwc')
    );
  });
});
