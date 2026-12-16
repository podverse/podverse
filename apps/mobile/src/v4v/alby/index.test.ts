import { beforeEach, describe, expect, it, vi } from 'vitest';

const v4vEnabled = vi.hoisted(() => {
  return { current: false };
});

vi.mock('../../config', () => {
  return {
    getMobileConfig: () => {
      return { isV4vEnabled: v4vEnabled.current };
    },
  };
});

import {
  AlbyProviderError,
  connectAlby,
  disconnectAlby,
  getAlbyAccountSnapshot,
  isAlbyConfigured,
  isAlbyOAuthCallbackPath,
  loadAlbyConnection,
  payAlbyInvoice,
  refreshAlbyAccount,
  sendAlbyKeysends,
  subscribeAlbyConnection,
} from './index';

const callbackPaths = [
  'podverse-next://alby/callback',
  'podverse://alby/callback?code=1&state=2',
  '/alby/callback',
  'alby/callback',
  'podverse-next://nwc/callback',
  '',
] as const;

const expectNotConnected = async (run: () => Promise<unknown>): Promise<void> => {
  try {
    await run();
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(AlbyProviderError);
    if (!(error instanceof AlbyProviderError)) {
      throw new Error('expected AlbyProviderError', { cause: error });
    }
    expect(error.kind).toBe('not_connected');
    expect(error.httpStatus).toBeNull();
    return;
  }
  throw new Error('expected AlbyProviderError');
};

describe('Alby wallet', () => {
  beforeEach(() => {
    v4vEnabled.current = false;
  });

  it.each(callbackPaths)('treats %s as not an OAuth callback', (path) => {
    expect(isAlbyOAuthCallbackPath(path)).toBe(false);
  });

  it('follows the value-for-value flag', () => {
    expect(isAlbyConfigured()).toBe(false);
    v4vEnabled.current = true;
    expect(isAlbyConfigured()).toBe(true);
  });

  it('resolves connect as failed and keeps the wallet disconnected', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAlbyConnection(listener);

    await expect(connectAlby()).resolves.toEqual({ status: 'failed' });
    await expect(loadAlbyConnection()).resolves.toBeUndefined();
    await expect(disconnectAlby()).resolves.toBeUndefined();
    await expect(refreshAlbyAccount()).resolves.toBeNull();
    expect(getAlbyAccountSnapshot()).toBeNull();
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });

  it('refuses an invoice and a keysend when no wallet is connected', async () => {
    await expectNotConnected(() => payAlbyInvoice('lnbc1'));
    await expectNotConnected(() =>
      sendAlbyKeysends([{ amountSats: 1, destination: 'dest', customRecords: {} }])
    );
  });
});
