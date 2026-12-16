import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SyncedNotificationType } from '../auth';
import { syncChannelNotificationEnabled, syncChannelNotificationType } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import {
  rememberChannelIdentity,
  rememberChannelNotifications,
} from '../data/repositories/channelActionChromeRepository';
import { resolveSupportedLocale } from '../i18n/locale';
import {
  getChannelActionChrome,
  resolveChannelNotificationsEnabled,
} from '../lib/channelActionChrome';
import { promptPushFromChannelBellIfAllowed } from '../lib/notifications/channelBellPushPrompt';
import {
  type NotificationWrite,
  notificationWriteAccess,
} from '../lib/notifications/notificationWriteAccess';
import { useMembershipGate } from '../membership/MembershipGateProvider';
import { useAccessTier } from '../membership/useAccessTier';
import { useMembership } from '../membership/useMembership';
import { hasShownSignInPushPrompt } from '../prefs/signInPushPromptPrefs';
import { readDevicePushState } from '../push/devicePushState.read';
import { enablePushOnThisDevice } from '../push/enablePushOnThisDevice';

export type ChannelNotificationsState = {
  /** Already-keyed copy for a failed write; null while nothing has failed. */
  errorKey: string | null;
  /** True once the account holds a notification row for this channel. */
  isEnabled: boolean;
  /** True while any notification write for this channel is in flight. */
  isSaving: boolean;
  isTypeEnabled: (type: SyncedNotificationType) => boolean;
  /** Create or delete the channel's notification row. */
  setEnabled: (next: boolean) => Promise<void>;
  /** Add or remove one type on the channel's existing notification row. */
  setTypeEnabled: (type: SyncedNotificationType, next: boolean) => Promise<void>;
  /** Flip the row on or off in one tap, for the header bell. */
  toggleEnabled: () => Promise<void>;
};

/**
 * One reader and writer for a channel's notification state, shared by the header bell and the
 * channel settings pane on podcast, album, and artist detail.
 *
 * The account rows are the source of truth once a numeric channel id is known. Until then the
 * device cache and navigate preview keep the bell from painting "off" and then turning on
 * (`mobile-navigate-known-state`). Every write still replaces the account with the server's
 * answer, so the bell and the settings switches stay in agreement.
 *
 * `notificationWriteAccess` decides before the request. Login and membership open the gate and
 * send nothing. Wait and run send the request, and `handleGateError` catches a server denial the
 * client did not predict. Anything else surfaces as `errorKey` for the caller to render near the
 * control the user touched.
 *
 * Turning a channel on first shows the system push prompt while this device can still ask and the
 * sign-in push dialog has not been shown here for this account. The row is created whatever the
 * answer.
 *
 * Membership expiry is never described here. A lapsed member sees the gate, which explains renewal
 * in-app; expiry does not travel as a notification.
 */
export const useChannelNotifications = ({
  channelId,
  channelIdText,
  previewNotificationsEnabled,
}: {
  channelId: number | null;
  channelIdText: string;
  previewNotificationsEnabled?: boolean;
}): ChannelNotificationsState => {
  const { accessToken, account, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const membership = useMembership();
  const { i18n } = useTranslation();
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const isSignedIn = status === 'authenticated';
  const accountIdText = account?.id_text ?? null;
  const cachedChrome = getChannelActionChrome(channelIdText);
  const resolvedChannelId = channelId ?? cachedChrome?.channelId ?? null;

  const notificationChannel = useMemo(() => {
    if (resolvedChannelId === null) {
      return null;
    }
    return (
      account?.account_notification_channels?.find(
        (candidate) => candidate.channel_id === resolvedChannelId
      ) ?? null
    );
  }, [account?.account_notification_channels, resolvedChannelId]);

  const accountNotificationChannelIds = useMemo(
    () =>
      account === null || account === undefined
        ? undefined
        : (account.account_notification_channels ?? []).map((candidate) => candidate.channel_id),
    [account]
  );

  const isEnabled = isSignedIn
    ? resolveChannelNotificationsEnabled({
        accountNotificationChannelIds,
        cachedChannelId: cachedChrome?.channelId ?? null,
        cachedNotificationsEnabled: cachedChrome?.notificationsEnabled ?? null,
        channelId,
        previewNotificationsEnabled,
      })
    : false;

  useEffect(() => {
    if (channelId !== null) {
      rememberChannelIdentity(channelIdText, channelId);
    }
    if (resolvedChannelId !== null && accountNotificationChannelIds !== undefined) {
      rememberChannelNotifications(channelIdText, notificationChannel !== null);
    }
  }, [
    accountNotificationChannelIds,
    channelId,
    channelIdText,
    notificationChannel,
    resolvedChannelId,
  ]);

  const enabledTypes = useMemo(
    () =>
      new Set<string>(
        notificationChannel?.account_notification_channel_types?.map(
          (candidate) => candidate.type
        ) ?? []
      ),
    [notificationChannel]
  );

  const isTypeEnabled = useCallback(
    (type: SyncedNotificationType): boolean => enabledTypes.has(type),
    [enabledTypes]
  );

  /**
   * Every notification write shares the same shape: refuse or gate, run, then translate a failure
   * into either the gate or a message beside the control.
   */
  const runWrite = useCallback(
    async (kind: NotificationWrite, write: () => Promise<void>): Promise<void> => {
      if (isSaving) {
        return;
      }

      const decision = notificationWriteAccess({
        isSignedIn,
        isTierKnown,
        notificationsAllowed: evaluateFeature('notifications').allowed,
        write: kind,
      });
      if (decision === 'login') {
        openGate('needs_account');
        return;
      }
      if (decision === 'membership') {
        openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
        return;
      }

      setIsSaving(true);
      setErrorKey(null);
      try {
        await write();
      } catch (error) {
        if (!handleGateError(error)) {
          setErrorKey('errors.generic');
        }
      } finally {
        setIsSaving(false);
      }
    },
    [
      evaluateFeature,
      handleGateError,
      isSaving,
      isSignedIn,
      isTierKnown,
      membership.isExpired,
      openGate,
    ]
  );

  const setEnabled = useCallback(
    async (next: boolean): Promise<void> => {
      await runWrite(next ? 'channel_on' : 'channel_off', async () => {
        const auth = { accessToken, clearSession, refreshToken, setTokens };
        if (next && accountIdText !== null) {
          try {
            await promptPushFromChannelBellIfAllowed({
              enablePush: () =>
                enablePushOnThisDevice({ auth, locale: resolveSupportedLocale(i18n.language) }),
              readDevicePushState,
              readPromptShown: () => hasShownSignInPushPrompt(accountIdText),
            });
          } catch (error) {
            console.warn('Could not ask for push before turning on channel notifications', error);
          }
        }
        await syncChannelNotificationEnabled({
          auth,
          channelIdText,
          enabled: next,
          setAccount,
        });
      });
    },
    [
      accessToken,
      accountIdText,
      channelIdText,
      clearSession,
      i18n.language,
      refreshToken,
      runWrite,
      setAccount,
      setTokens,
    ]
  );

  const setTypeEnabled = useCallback(
    async (type: SyncedNotificationType, next: boolean): Promise<void> => {
      await runWrite(next ? 'channel_type_on' : 'channel_type_off', async () => {
        await syncChannelNotificationType({
          auth: { accessToken, clearSession, refreshToken, setTokens },
          channelIdText,
          enabled: next,
          setAccount,
          type,
        });
      });
    },
    [accessToken, channelIdText, clearSession, refreshToken, runWrite, setAccount, setTokens]
  );

  const toggleEnabled = useCallback(async (): Promise<void> => {
    await setEnabled(!isEnabled);
  }, [isEnabled, setEnabled]);

  return {
    errorKey,
    isEnabled,
    isSaving,
    isTypeEnabled,
    setEnabled,
    setTypeEnabled,
    toggleEnabled,
  };
};
