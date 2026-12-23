import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { getValueForValueAgreementChoice } from '@podverse/helpers/boostsAgreement';
import {
  type BoostPaymentMethodState,
  isBoostPaymentMethodRailSupported,
} from '@podverse/v4v-helpers';

import { requestWithMobileAuthRefresh } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import { getMobileConfig } from '../../config';
import { type NwcConnectGateView, nwcConnectGateView } from '../nwcConnectGate';
import { getMobileNwcController } from './nwcController';

type AgreementLoad = 'idle' | 'loading' | 'ready' | 'error';

const DISABLED_STATE: BoostPaymentMethodState = { status: 'checking' };

const subscribeIdle = (): (() => void) => () => {};

const getDisabledState = (): BoostPaymentMethodState => DISABLED_STATE;

export type NwcConnectGateState = {
  nwcRailOn: boolean;
  signedIn: boolean;
  state: BoostPaymentMethodState;
  gate: NwcConnectGateView;
  /** The agreement request finished without a version, so the gate cannot decide. */
  agreementError: boolean;
  reloadAgreement: () => void;
};

/**
 * Shared auth, controller, and Boosts-agreement gate state for the Lightning Wallet setup
 * screens. Wallet actions still run only after the gate settles.
 */
export function useNwcConnectGate(): NwcConnectGateState {
  const { accessToken, account, clearSession, refreshToken, setTokens, status } = useAuth();
  const nwcRailOn = isBoostPaymentMethodRailSupported('nwc', getMobileConfig().boostRails);
  const signedIn = status === 'authenticated';
  const accountReady = signedIn && account !== null;
  const accountId = accountReady && account !== null ? account.id_text : null;
  const hasAccessToken = accessToken !== null && accessToken !== '';
  const walletActive = nwcRailOn && signedIn;
  const [agreementLoad, setAgreementLoad] = useState<AgreementLoad>('idle');
  const [agreementVersion, setAgreementVersion] = useState('');
  const [agreementReloadKey, setAgreementReloadKey] = useState(0);
  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };

  const state = useSyncExternalStore(
    walletActive ? getMobileNwcController().subscribe : subscribeIdle,
    walletActive ? getMobileNwcController().getState : getDisabledState
  );

  useEffect(() => {
    if (!signedIn) {
      setAgreementVersion('');
      setAgreementLoad('idle');
      return;
    }
    if (!hasAccessToken || accountId === null) {
      setAgreementLoad('loading');
      return;
    }

    let cancelled = false;
    setAgreementLoad('loading');
    void requestWithMobileAuthRefresh(authRef.current, (api) =>
      api.reqLegalValueForValueAgreement()
    )
      .then((data) => {
        if (cancelled) {
          return;
        }
        const loadedVersion: unknown = data.version;
        setAgreementVersion(typeof loadedVersion === 'string' ? loadedVersion : '');
        setAgreementLoad('ready');
      })
      .catch((error: unknown) => {
        console.warn('[useNwcConnectGate] Value for Value agreement load failed', error);
        if (cancelled) {
          return;
        }
        setAgreementVersion('');
        setAgreementLoad('error');
      });

    return () => {
      cancelled = true;
    };
  }, [accountId, agreementReloadKey, hasAccessToken, signedIn]);

  const agreementChoice =
    accountReady && account !== null && agreementVersion !== ''
      ? getValueForValueAgreementChoice(account.account_settings ?? null, agreementVersion)
      : null;
  const agreementError =
    agreementLoad === 'error' || (agreementLoad === 'ready' && agreementVersion === '');
  const gate = nwcConnectGateView({
    agreementReady: agreementLoad === 'ready' && agreementVersion !== '',
    choice: agreementChoice,
    connected: state.status === 'connected',
  });
  const reloadAgreement = useCallback(() => {
    setAgreementReloadKey((current) => current + 1);
  }, []);

  return { nwcRailOn, signedIn, state, gate, agreementError, reloadAgreement };
}
