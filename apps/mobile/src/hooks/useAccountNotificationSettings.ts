import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState } from 'react-native';

import type { DTOAccountNotificationPreference, NotificationCategoryEnum } from '@podverse/helpers';
import type { DevicePushState } from '@podverse/helpers/notificationPush';
import { shouldShowDevicePushBanner } from '@podverse/helpers/notificationPush';

import { requestWithMobileAuthRefresh } from '../auth';
import { useAuth } from '../auth/AuthProvider';
import type { SyncedNotificationType } from '../auth/syncAccountPrefs';
import {
  syncAutoEnableOnSubscribeToAccountSettings,
  syncNotificationTypeToAccountSettings,
} from '../auth/syncAccountPrefs';
import { getMobileConfig } from '../config';
import { notificationsRepository } from '../data/repositories';
import { subscriptionsRepository } from '../data/repositories/subscriptionsRepository';
import { resolveSupportedLocale } from '../i18n/locale';
import { accountHasAnyPushDevice } from '../lib/notifications/applyFirstSubscribePushChoice';
import { useMembershipGate } from '../membership/MembershipGateProvider';
import {
  setAccountPushPreferences,
  setDevicePushStateForBanners,
} from '../notifications/accountPushPreferenceStore';
import {
  getBannerNotificationEnabled,
  hydrateBannerNotificationPrefs,
  subscribeBannerNotificationPrefs,
} from '../prefs/bannerNotificationPrefs';
import { readDevicePushState } from '../push/devicePushState.read';
import { enablePushOnThisDevice } from '../push/enablePushOnThisDevice';

export type NotificationApplyDialog = null | 'auto_enable' | 'type_default';

export function useAccountNotificationSettings() {
  const { t, i18n } = useTranslation();
  const { accessToken, account, clearSession, refreshToken, setAccount, setTokens, status } =
    useAuth();
  const isAuthenticated = status === 'authenticated';
  const { handleGateError } = useMembershipGate();
  const [notificationPreferences, setNotificationPreferences] = useState<
    DTOAccountNotificationPreference[]
  >([]);
  const [errorMessageKey, setErrorMessageKey] = useState<string | null>(null);
  const [devicePushState, setDevicePushState] = useState<DevicePushState | null>(null);
  const [accountHasPushDevice, setAccountHasPushDevice] = useState<boolean | null>(null);
  const [blockedGuidanceVisible, setBlockedGuidanceVisible] = useState(false);
  const [devicePushBannerBusy, setDevicePushBannerBusy] = useState(false);
  const devicePushStateRef = useRef<DevicePushState | null>(null);
  devicePushStateRef.current = devicePushState;
  const [applyDialog, setApplyDialog] = useState<NotificationApplyDialog>(null);
  const [pendingDefault, setPendingDefault] = useState<boolean>(false);
  const [pendingType, setPendingType] = useState<SyncedNotificationType | null>(null);
  const [affectedCount, setAffectedCount] = useState(0);
  useSyncExternalStore(subscribeBannerNotificationPrefs, getBannerNotificationEnabled);

  const selectedLocale = resolveSupportedLocale(i18n.language);
  const pushProvider = getMobileConfig().pushProvider;
  const pushDeliveryReady = devicePushState === null ? null : devicePushState === 'enabled';
  const showPushRequirement = pushDeliveryReady === false;
  const pushRequirementKey =
    pushProvider === 'fcm'
      ? 'settings.notifications.preference_push_requirement_device'
      : 'settings.notifications.preference_push_requirement_unified_push';
  const showDevicePushBanner =
    isAuthenticated &&
    accountHasPushDevice !== null &&
    devicePushState !== null &&
    shouldShowDevicePushBanner({
      accountHasPushDevice,
      devicePushState,
      preferences: notificationPreferences,
    });

  const requestContext = useMemo(
    () => ({
      accessToken,
      clearSession,
      refreshToken,
      setTokens,
    }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void readDevicePushState()
        .then((next) => {
          if (!cancelled) {
            setDevicePushState(next);
            setDevicePushStateForBanners(next);
          }
        })
        .catch((error: unknown) => {
          console.warn("Could not read this device's push state", error);
        });
      return () => {
        cancelled = true;
      };
    }, [])
  );

  useEffect(() => {
    let appIsActive = AppState.currentState !== 'background';
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        const returnedFromBackground = !appIsActive;
        appIsActive = true;
        if (!returnedFromBackground) {
          return;
        }
        const previous = devicePushStateRef.current;
        void readDevicePushState()
          .then(async (next) => {
            setDevicePushState(next);
            setDevicePushStateForBanners(next);
            if (previous === 'blocked' && next === 'enabled') {
              await enablePushOnThisDevice({ auth: requestContext, locale: selectedLocale });
            }
          })
          .catch((error: unknown) => {
            console.warn("Could not refresh this device's push state", error);
          });
        return;
      }
      if (nextAppState === 'background') {
        appIsActive = false;
      }
    });
    return () => {
      subscription.remove();
    };
  }, [requestContext, selectedLocale]);

  useEffect(() => {
    void hydrateBannerNotificationPrefs();
  }, []);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      if (!isAuthenticated) {
        setNotificationPreferences([]);
        return;
      }

      try {
        const rows = await notificationsRepository.listPreferences(requestContext);
        setAccountPushPreferences(rows);
        if (!isMounted) {
          return;
        }
        setNotificationPreferences(rows);
      } catch (error) {
        if (!isMounted) {
          return;
        }
        console.warn('Could not load notification preferences', error);
        setNotificationPreferences([]);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, requestContext]);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      if (!isAuthenticated) {
        setAccountHasPushDevice(null);
        return;
      }

      try {
        const hasDevice = await accountHasAnyPushDevice(requestContext);
        if (isMounted) {
          setAccountHasPushDevice(hasDevice);
        }
      } catch (error) {
        if (!isMounted) {
          return;
        }
        console.warn('Could not check the account for push devices', error);
        setAccountHasPushDevice(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, requestContext]);

  const showNotificationLoginAlert = useCallback(() => {
    Alert.alert(
      t('settings.notifications.login_required_title'),
      t('settings.notifications.login_required_message'),
      [{ text: t('misc.ok') }]
    );
  }, [t]);

  const settingsNotification = account?.account_settings?.account_settings_notification;
  const autoEnableOnSubscribe = settingsNotification?.auto_enable_on_subscribe ?? false;
  const enabledDefaultTypes = useMemo(
    () =>
      new Set<string>(
        (settingsNotification?.account_settings_notification_types ?? []).map((row) => row.type)
      ),
    [settingsNotification]
  );

  const handleAutoEnableOnSubscribeToggle = useCallback(
    async (nextValue: boolean) => {
      setErrorMessageKey(null);

      if (!isAuthenticated) {
        showNotificationLoginAlert();
        return;
      }

      try {
        await syncAutoEnableOnSubscribeToAccountSettings({
          auth: requestContext,
          enabled: nextValue,
          setAccount,
        });

        const count = nextValue
          ? (await subscriptionsRepository.list()).length
          : (
              await requestWithMobileAuthRefresh(requestContext, (api) =>
                api.reqAccountNotificationChannelsGetAll()
              )
            ).length;

        if (count === 0) {
          return;
        }

        setPendingDefault(nextValue);
        setAffectedCount(count);
        setApplyDialog('auto_enable');
      } catch (error) {
        if (handleGateError(error)) {
          return;
        }
        setErrorMessageKey('errors.generic');
      }
    },
    [handleGateError, isAuthenticated, requestContext, setAccount, showNotificationLoginAlert]
  );

  const handleNotificationTypeDefaultToggle = useCallback(
    async (type: SyncedNotificationType, nextValue: boolean) => {
      setErrorMessageKey(null);

      if (!isAuthenticated) {
        showNotificationLoginAlert();
        return;
      }

      try {
        await syncNotificationTypeToAccountSettings({
          auth: requestContext,
          enabled: nextValue,
          setAccount,
          type,
        });

        const channels = await requestWithMobileAuthRefresh(requestContext, (api) =>
          api.reqAccountNotificationChannelsGetAll()
        );
        if (channels.length === 0) {
          return;
        }

        setPendingType(type);
        setPendingDefault(nextValue);
        setAffectedCount(channels.length);
        setApplyDialog('type_default');
      } catch (error) {
        if (handleGateError(error)) {
          return;
        }
        setErrorMessageKey('errors.generic');
      }
    },
    [handleGateError, isAuthenticated, requestContext, setAccount, showNotificationLoginAlert]
  );

  const confirmApplyDialog = useCallback(async () => {
    const dialog = applyDialog;
    setApplyDialog(null);
    if (dialog === null) {
      return;
    }

    try {
      if (dialog === 'auto_enable') {
        if (pendingDefault) {
          await requestWithMobileAuthRefresh(requestContext, (api) =>
            api.reqAccountNotificationChannelsBulkEnable()
          );
        } else {
          await requestWithMobileAuthRefresh(requestContext, (api) =>
            api.reqAccountNotificationChannelsBulkDisable()
          );
        }
        return;
      }

      if (dialog === 'type_default' && pendingType !== null) {
        await requestWithMobileAuthRefresh(requestContext, (api) =>
          api.reqAccountNotificationChannelsBulkType({
            enabled: pendingDefault,
            type: pendingType,
          })
        );
      }
    } catch (error) {
      if (handleGateError(error)) {
        return;
      }
      setErrorMessageKey('errors.generic');
    }
  }, [applyDialog, handleGateError, pendingDefault, pendingType, requestContext]);

  const handleDevicePushBannerAction = useCallback(async () => {
    if (devicePushState === 'blocked') {
      setBlockedGuidanceVisible(true);
      return;
    }
    setDevicePushBannerBusy(true);
    setErrorMessageKey(null);
    try {
      const result = await enablePushOnThisDevice({
        auth: requestContext,
        locale: selectedLocale,
      });
      setDevicePushState(await readDevicePushState());
      if (result.outcome === 'not_registered') {
        setErrorMessageKey('errors.generic');
      }
    } catch (error) {
      console.warn('Could not enable push from the notification settings banner', error);
      setErrorMessageKey('errors.generic');
    } finally {
      setDevicePushBannerBusy(false);
    }
  }, [devicePushState, requestContext, selectedLocale]);

  const handleNotificationPreferenceToggle = useCallback(
    async (params: {
      category: NotificationCategoryEnum;
      channel: 'in_app' | 'push';
      enabled: boolean;
      forceInAppEnabled: boolean;
    }) => {
      setErrorMessageKey(null);

      if (!isAuthenticated) {
        showNotificationLoginAlert();
        return;
      }

      const existing = notificationPreferences.find((row) => row.category === params.category);
      if (existing === undefined) {
        return;
      }

      const nextInAppEnabled =
        params.forceInAppEnabled || params.channel === 'in_app'
          ? params.forceInAppEnabled
            ? true
            : params.enabled
          : existing.in_app_enabled;
      const nextPushEnabled = params.channel === 'push' ? params.enabled : existing.push_enabled;

      if (params.channel === 'push' && params.enabled) {
        const result = await enablePushOnThisDevice({
          auth: requestContext,
          locale: selectedLocale,
        });
        const nextDevicePushState = await readDevicePushState();
        setDevicePushState(nextDevicePushState);
        setDevicePushStateForBanners(nextDevicePushState);
        if (result.outcome === 'denied') {
          setErrorMessageKey('settings.notifications.permission_required');
          return;
        }
        if (result.outcome === 'enabled') {
          setAccountHasPushDevice(true);
        }
      }

      const optimisticPreferences = notificationPreferences.map((row) => {
        if (row.category !== params.category) {
          return row;
        }
        return {
          ...row,
          in_app_enabled: nextInAppEnabled,
          push_enabled: nextPushEnabled,
        };
      });
      setNotificationPreferences(optimisticPreferences);
      setAccountPushPreferences(optimisticPreferences);

      try {
        const updated = await notificationsRepository.updatePreferences(requestContext, {
          preferences: [
            {
              category: params.category,
              in_app_enabled: nextInAppEnabled,
              push_enabled: nextPushEnabled,
            },
          ],
        });
        setNotificationPreferences(updated);
        setAccountPushPreferences(updated);
      } catch (error) {
        setNotificationPreferences(notificationPreferences);
        setAccountPushPreferences(notificationPreferences);
        if (handleGateError(error)) {
          return;
        }
        setErrorMessageKey('errors.generic');
      }
    },
    [
      handleGateError,
      isAuthenticated,
      notificationPreferences,
      requestContext,
      selectedLocale,
      showNotificationLoginAlert,
    ]
  );

  return {
    affectedCount,
    applyDialog,
    autoEnableOnSubscribe,
    blockedGuidanceVisible,
    confirmApplyDialog,
    devicePushBannerBusy,
    devicePushState,
    enabledDefaultTypes,
    errorMessageKey,
    handleAutoEnableOnSubscribeToggle,
    handleDevicePushBannerAction,
    handleNotificationPreferenceToggle,
    handleNotificationTypeDefaultToggle,
    isAuthenticated,
    notificationPreferences,
    pendingDefault,
    pushDeliveryReady,
    pushProvider,
    pushRequirementKey,
    setApplyDialog,
    setBlockedGuidanceVisible,
    setErrorMessageKey,
    showDevicePushBanner,
    showNotificationLoginAlert,
    showPushRequirement,
  };
}
