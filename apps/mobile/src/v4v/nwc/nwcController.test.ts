import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  const emptyAccess = (): string | null => null;
  return {
    access: emptyAccess(),
    unavailable: false,
    connect: vi.fn(async () => ({ outcome: 'connected' as const })),
    connectWithUri: vi.fn(async (_uri: string) => ({ outcome: 'connected' as const })),
    openAlbyHub: vi.fn(async () => ({ outcome: 'connected' as const })),
    cancelConnect: vi.fn(async () => undefined),
    approvalStartedAtMs: vi.fn(() => 1234),
    resume: vi.fn(async () => undefined),
    writeConnection: vi.fn(async () => undefined),
    writePending: vi.fn(async () => undefined),
    writeDisplay: vi.fn(async () => undefined),
    clear: vi.fn(async () => undefined),
  };
});

vi.mock('nostr-tools/pure', () => ({
  verifyEvent: () => false,
}));

vi.mock('react-native', () => ({
  AppState: {
    addEventListener: () => ({ remove: () => undefined }),
  },
  Linking: {
    openURL: async () => undefined,
  },
}));

vi.mock('../../auth/secureTokenStorage', () => ({
  readSecureTokenResult: async () => {
    if (harness.unavailable) {
      return { status: 'unavailable' as const, error: new Error('locked') };
    }
    return { status: 'ok' as const, value: harness.access };
  },
}));

vi.mock('../../config', () => ({
  getMobileConfig: () => ({ nwcRelayUrl: 'wss://relay.example' }),
}));

vi.mock('../../config/env', () => ({
  getMobileNodeEnvFromEnv: () => 'test',
}));

vi.mock('../../lib/mobileBrandName', () => ({
  mobileBrandName: () => 'Podverse',
}));

vi.mock('./nwcSecretStore', () => ({
  createNwcDeviceStore: () => ({
    clear: () => harness.clear(),
    deletePending: async () => undefined,
    readConnection: async () => ({ status: 'absent' as const }),
    readDisplay: async () => null,
    readPending: async () => null,
    writeConnection: () => harness.writeConnection(),
    writeDisplay: () => harness.writeDisplay(),
    writePending: () => harness.writePending(),
  }),
}));

vi.mock('@podverse/v4v-btc-ln', () => ({
  createNwcController: () => ({
    connect: () => harness.connect(),
    connectWithUri: (uri: string) => harness.connectWithUri(uri),
    connectedWalletPubkeyPreview: () => null,
    disconnect: async () => undefined,
    getPaymentProvider: async () => null,
    getState: () => ({ status: 'not_set_up' as const }),
    lastConnectFailure: () => null,
    openAlbyHub: () => harness.openAlbyHub(),
    cancelConnect: () => harness.cancelConnect(),
    approvalStartedAtMs: () => harness.approvalStartedAtMs(),
    resume: () => harness.resume(),
    subscribe: () => () => undefined,
  }),
}));

import { getMobileNwcController, NWC_SIGN_IN_REQUIRED_RESULT } from './nwcController';

const expectStoredNothing = (): void => {
  expect(harness.connect).not.toHaveBeenCalled();
  expect(harness.connectWithUri).not.toHaveBeenCalled();
  expect(harness.openAlbyHub).not.toHaveBeenCalled();
  expect(harness.cancelConnect).not.toHaveBeenCalled();
  expect(harness.resume).not.toHaveBeenCalled();
  expect(harness.writeConnection).not.toHaveBeenCalled();
  expect(harness.writePending).not.toHaveBeenCalled();
  expect(harness.writeDisplay).not.toHaveBeenCalled();
  expect(harness.clear).not.toHaveBeenCalled();
};

describe('mobile NWC controller sign-in guard', () => {
  beforeEach(() => {
    harness.access = null;
    harness.unavailable = false;
    harness.connect.mockClear();
    harness.connectWithUri.mockClear();
    harness.openAlbyHub.mockClear();
    harness.cancelConnect.mockClear();
    harness.approvalStartedAtMs.mockClear();
    harness.resume.mockClear();
    harness.writeConnection.mockClear();
    harness.writePending.mockClear();
    harness.writeDisplay.mockClear();
    harness.clear.mockClear();
  });

  it('returns sign_in_required for each connect path when signed out and stores nothing', async () => {
    const mobile = getMobileNwcController();

    await expect(mobile.connect()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.connectWithUri('nostr+walletconnect://paste')).resolves.toBe(
      NWC_SIGN_IN_REQUIRED_RESULT
    );
    await expect(mobile.openAlbyHub()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.cancelConnect()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.resume()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    expectStoredNothing();
  });

  it('does not connect when the token store cannot be read', async () => {
    harness.unavailable = true;
    harness.access = 'access-token';
    const mobile = getMobileNwcController();

    await expect(mobile.connect()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.connectWithUri('nostr+walletconnect://paste')).resolves.toBe(
      NWC_SIGN_IN_REQUIRED_RESULT
    );
    await expect(mobile.openAlbyHub()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.cancelConnect()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(mobile.resume()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    expectStoredNothing();
  });

  it('runs each connect path when an access token is stored', async () => {
    harness.access = 'access-token';
    const mobile = getMobileNwcController();

    await expect(mobile.connect()).resolves.toEqual({ outcome: 'connected' });
    await expect(mobile.connectWithUri('nostr+walletconnect://paste')).resolves.toEqual({
      outcome: 'connected',
    });
    await expect(mobile.openAlbyHub()).resolves.toEqual({ outcome: 'connected' });
    await expect(mobile.cancelConnect()).resolves.toBeUndefined();
    await expect(mobile.resume()).resolves.toBeUndefined();
    expect(mobile.approvalStartedAtMs()).toBe(1234);
    expect(harness.connect).toHaveBeenCalledOnce();
    expect(harness.connectWithUri).toHaveBeenCalledWith('nostr+walletconnect://paste');
    expect(harness.openAlbyHub).toHaveBeenCalledOnce();
    expect(harness.cancelConnect).toHaveBeenCalledOnce();
    expect(harness.resume).toHaveBeenCalledOnce();
  });
});
