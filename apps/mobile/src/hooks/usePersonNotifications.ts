import { useMemo, useState } from 'react';

import type { DTOAccount } from '@podverse/helpers';

import { requestWithMobileAuthRefresh } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import { useMembershipGate } from '../membership/MembershipGateProvider';
import { useAccessTier } from '../membership/useAccessTier';

export type PersonNotificationsState = {
  allow: boolean;
  isSaving: boolean;
  setAllow: (next: boolean) => Promise<void>;
  setTheirShows: (next: boolean) => Promise<void>;
  theirShows: boolean;
};

export function usePersonNotifications(personIdText: string): PersonNotificationsState {
  const { accessToken, account, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature } = useAccessTier();
  const [isSaving, setIsSaving] = useState(false);
  const auth = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );
  const row = account?.account_notification_persons?.find(
    (person) => person.person_id_text === personIdText
  );

  const applyAccount = (updated: DTOAccount) => {
    setAccount(updated);
  };

  const setAllow = async (next: boolean) => {
    if (isSaving) {
      return;
    }
    if (status !== 'authenticated') {
      openGate('needs_account');
      return;
    }
    if (next) {
      const access = evaluateFeature('notifications');
      if (!access.allowed) {
        openGate(access.reason);
        return;
      }
    }
    setIsSaving(true);
    try {
      const updated = await requestWithMobileAuthRefresh(auth, async (api) =>
        next
          ? api.reqAccountNotificationPersonEnable({ person_id_text: personIdText })
          : api.reqAccountNotificationPersonDisable({ person_id_text: personIdText })
      );
      applyAccount(updated);
    } catch (error) {
      handleGateError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const setTheirShows = async (next: boolean) => {
    if (isSaving) {
      return;
    }
    if (status !== 'authenticated') {
      openGate('needs_account');
      return;
    }
    const access = evaluateFeature('notifications');
    if (!access.allowed) {
      openGate(access.reason);
      return;
    }
    setIsSaving(true);
    try {
      const updated = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqAccountNotificationPersonHostedShows({
          notify_for_hosted_shows: next,
          person_id_text: personIdText,
        })
      );
      applyAccount(updated);
    } catch (error) {
      handleGateError(error);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    allow: row !== undefined,
    isSaving,
    setAllow,
    setTheirShows,
    theirShows: row?.notify_for_hosted_shows !== false,
  };
}
