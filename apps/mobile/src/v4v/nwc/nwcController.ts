/**
 * One wallet controller for this phone. Secure Store is read when a call asks for the
 * connection, not when this module loads. Returning to the foreground resumes an approval
 * that was already waiting. The navigator imports this module so that listener exists
 * while the connect screen is closed.
 *
 * Connect, paste, Alby Hub, and resume run only when Secure Store holds the access token
 * AuthProvider reads to decide the session. An unreadable store is not that token.
 *
 * The saved connection is bound to the account snapshot AuthProvider already keeps. This module
 * does not read the access token a second way to learn that id.
 */
import { verifyEvent as verifyNostrEvent } from 'nostr-tools/pure';
import { AppState, Linking } from 'react-native';

import { createNwcController, type NwcController, type NwcNostrEvent } from '@podverse/v4v-btc-ln';

import { readSecureTokenResult } from '../../auth/secureTokenStorage';
import { getMobileConfig } from '../../config';
import { getMobileNodeEnvFromEnv } from '../../config/env';
import { mobileBrandName } from '../../lib/mobileBrandName';
import { createNwcDeviceStore } from './nwcSecretStore';

const verifyEvent = (event: NwcNostrEvent): boolean => verifyNostrEvent(event);

/** Fixed refusal. Setup did not start, and nothing was stored. */
export const NWC_SIGN_IN_REQUIRED_RESULT = Object.freeze({
  outcome: 'sign_in_required' as const,
});

/**
 * AuthProvider treats a null access token as signed out. A store that cannot be read is
 * left unknown there, and it is not a session this controller may use.
 */
const walletSetupAllowed = async (): Promise<boolean> => {
  const result = await readSecureTokenResult('accessToken');
  return result.status === 'ok' && result.value !== null;
};

/**
 * The cached `/auth/me` account. Loaded when a wallet call needs it, so importing this module
 * does not open the database.
 */
const readWalletOwnerAccountIdText = async (): Promise<string | null> => {
  const { accountRepository } = await import('../../data/repositories/accountRepository');
  const account = await accountRepository.getSnapshot();
  const idText = account?.id_text;
  return typeof idText === 'string' && idText.length > 0 ? idText : null;
};

const noteWalletOwnerMismatch = (code: string): void => {
  void import('../../debug/debugTraceRuntime')
    .then(({ debugTrace }) => {
      debugTrace.note('session', code);
    })
    .catch(() => undefined);
};

const whenSignedIn = async <T>(
  run: () => Promise<T>
): Promise<T | typeof NWC_SIGN_IN_REQUIRED_RESULT> => {
  if (!(await walletSetupAllowed())) {
    return NWC_SIGN_IN_REQUIRED_RESULT;
  }
  return run();
};

const guardNwcController = (inner: NwcController) => ({
  ...inner,
  connect: () => whenSignedIn(() => inner.connect()),
  connectWithUri: (uri: string) => whenSignedIn(() => inner.connectWithUri(uri)),
  openAlbyHub: () => whenSignedIn(() => inner.openAlbyHub()),
  cancelConnect: () => whenSignedIn(() => inner.cancelConnect()),
  resume: () => whenSignedIn(() => inner.resume()),
});

let controller: ReturnType<typeof guardNwcController> | null = null;

export const getMobileNwcController = (): ReturnType<typeof guardNwcController> => {
  if (controller === null) {
    controller = guardNwcController(
      createNwcController({
        allowInsecureRelay: getMobileNodeEnvFromEnv() !== 'production',
        appName: mobileBrandName(),
        openUrl: (url) => Linking.openURL(url),
        currentOwner: readWalletOwnerAccountIdText,
        onOwnerMismatch: noteWalletOwnerMismatch,
        relayUrl: getMobileConfig().nwcRelayUrl,
        returnTo: null,
        store: createNwcDeviceStore(),
        verifyEvent,
      })
    );
  }
  return controller;
};

export const nwcPaymentMethodAdapter = getMobileNwcController();

export const disconnectNwc = (): Promise<void> => getMobileNwcController().disconnect();

export const resumeNwcApproval = (): Promise<void | typeof NWC_SIGN_IN_REQUIRED_RESULT> =>
  getMobileNwcController().resume();

AppState.addEventListener('change', (nextState) => {
  if (nextState === 'active') {
    void resumeNwcApproval();
  }
});
