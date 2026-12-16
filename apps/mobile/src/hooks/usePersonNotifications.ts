import { useMemo, useState } from 'react';

import type { DTOAccount } from '@podverse/helpers';

import { requestWithMobileAuthRefresh } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import {
  type NotificationWrite,
  notificationWriteAccess,
} from '../lib/notifications/notificationWriteAccess';
import { useMembershipGate } from '../membership/MembershipGateProvider';
import { useAccessTier } from '../membership/useAccessTier';
import { useMembership } from '../membership/useMembership';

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
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const membership = useMembership();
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

  const continueWrite = (write: NotificationWrite): boolean => {
    const decision = notificationWriteAccess({
      isSignedIn: status === 'authenticated',
      isTierKnown,
      notificationsAllowed: evaluateFeature('notifications').allowed,
      write,
    });
    if (decision === 'login') {
      openGate('needs_account');
      return false;
    }
    if (decision === 'membership') {
      openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
      return false;
    }
    return true;
  };

  const setAllow = async (next: boolean) => {
    if (isSaving) {
      return;
    }
    if (!continueWrite(next ? 'person_on' : 'person_off')) {
      return;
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
    if (!continueWrite('person_shows')) {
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
