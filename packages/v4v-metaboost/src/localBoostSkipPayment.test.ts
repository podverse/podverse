import { describe, expect, it } from 'vitest';

import {
  isLocalBoostPaymentSkipped,
  localBoostDeveloperNoticeKey,
  localBoostSkipTotalMsat,
  localBoostWalletOptional,
  parseLocalBoostDeveloperMode,
  shouldSkipLightningPayment,
} from './localBoostSkipPayment.js';

describe('parseLocalBoostDeveloperMode', () => {
  it('reads the two modes and treats true as skip-wallet outside production', () => {
    expect(parseLocalBoostDeveloperMode('development', 'require-wallet')).toBe('require-wallet');
    expect(parseLocalBoostDeveloperMode('test', 'skip-wallet')).toBe('skip-wallet');
    expect(parseLocalBoostDeveloperMode(undefined, 'true')).toBe('skip-wallet');
    expect(parseLocalBoostDeveloperMode('development', ' true ')).toBe('skip-wallet');
  });

  it('stays off in production and for empty or unknown values', () => {
    expect(parseLocalBoostDeveloperMode('production', 'require-wallet')).toBe('off');
    expect(parseLocalBoostDeveloperMode('production', 'true')).toBe('off');
    expect(parseLocalBoostDeveloperMode('development', '1')).toBe('off');
    expect(parseLocalBoostDeveloperMode('development', 'TRUE')).toBe('off');
    expect(parseLocalBoostDeveloperMode('development', '')).toBe('off');
    expect(parseLocalBoostDeveloperMode('development', null)).toBe('off');
    expect(parseLocalBoostDeveloperMode('development', undefined)).toBe('off');
  });
});

describe('isLocalBoostPaymentSkipped', () => {
  it('is on for either developer mode outside production', () => {
    expect(isLocalBoostPaymentSkipped('development', 'require-wallet')).toBe(true);
    expect(isLocalBoostPaymentSkipped('development', 'skip-wallet')).toBe(true);
    expect(isLocalBoostPaymentSkipped('development', 'true')).toBe(true);
    expect(isLocalBoostPaymentSkipped('production', 'true')).toBe(false);
    expect(isLocalBoostPaymentSkipped('development', '')).toBe(false);
  });
});

describe('localBoostWalletOptional', () => {
  it('is optional only in skip-wallet', () => {
    expect(localBoostWalletOptional('skip-wallet')).toBe(true);
    expect(localBoostWalletOptional('require-wallet')).toBe(false);
    expect(localBoostWalletOptional('off')).toBe(false);
  });
});

describe('localBoostDeveloperNoticeKey', () => {
  it('names the selected mode', () => {
    expect(localBoostDeveloperNoticeKey('require-wallet')).toBe('developer_skip_require_wallet');
    expect(localBoostDeveloperNoticeKey('skip-wallet')).toBe('developer_skip_skip_wallet');
    expect(localBoostDeveloperNoticeKey('off')).toBeNull();
  });
});

describe('shouldSkipLightningPayment', () => {
  it('skips the wallet whenever a developer mode is on', () => {
    expect(shouldSkipLightningPayment(true)).toBe(true);
    expect(shouldSkipLightningPayment(false)).toBe(false);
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
