import { describe, expect, it } from 'vitest';

import {
  isLocalBoostPaymentSkipped,
  localBoostSkipTotalMsat,
  shouldSkipLightningForMetaboostPost,
} from './localBoostSkipPayment.js';

describe('isLocalBoostPaymentSkipped', () => {
  it('is on only for the exact flag outside production', () => {
    expect(isLocalBoostPaymentSkipped('development', 'true')).toBe(true);
    expect(isLocalBoostPaymentSkipped('test', 'true')).toBe(true);
    expect(isLocalBoostPaymentSkipped(undefined, 'true')).toBe(true);
    expect(isLocalBoostPaymentSkipped('production', 'true')).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', '1')).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', 'TRUE')).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', '')).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', null)).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', undefined)).toBe(false);
  });
});

describe('shouldSkipLightningForMetaboostPost', () => {
  const ready = {
    paymentSkipped: true,
    shouldPost: true,
    hasMetaBoostTarget: true,
    senderGuid: '11111111-1111-4111-8111-111111111111',
  };

  it('skips only when a MetaBoost post would follow the largest split', () => {
    expect(shouldSkipLightningForMetaboostPost(ready)).toBe(true);
    expect(shouldSkipLightningForMetaboostPost({ ...ready, paymentSkipped: false })).toBe(false);
    expect(shouldSkipLightningForMetaboostPost({ ...ready, shouldPost: false })).toBe(false);
    expect(shouldSkipLightningForMetaboostPost({ ...ready, hasMetaBoostTarget: false })).toBe(
      false
    );
    expect(shouldSkipLightningForMetaboostPost({ ...ready, senderGuid: null })).toBe(false);
    expect(shouldSkipLightningForMetaboostPost({ ...ready, senderGuid: '   ' })).toBe(false);
  });
});

describe('localBoostSkipTotalMsat', () => {
  it('converts a positive sat amount to millisatoshis', () => {
    expect(localBoostSkipTotalMsat(100)).toBe(100_000);
    expect(localBoostSkipTotalMsat(1.5)).toBe(1_500);
    expect(localBoostSkipTotalMsat(0)).toBeNull();
    expect(localBoostSkipTotalMsat(-1)).toBeNull();
    expect(localBoostSkipTotalMsat(Number.NaN)).toBeNull();
  });
});
