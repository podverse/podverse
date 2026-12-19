import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { WarningBanner } from '../../components/feedback/WarningBanner';
import { SettingsNavRow, SettingsRowDescription, SettingsSwitchRow } from '../../components/form';
import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { useAccountNotificationSettings } from '../../hooks/useAccountNotificationSettings';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import { openSystemNotificationSettings } from '../../push/fcmTransport';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

export function MoreSettingsNotificationsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const settings = useAccountNotificationSettings();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardIntro: {
          gap: settingsCardInnerGap(tokens.spacing),
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        screenError: {
          marginTop: tokens.spacing.sm,
        },
        sectionHeading: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          fontWeight: '700',
        },
        warningText: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <MobileScreenContainer testID="more-settings-notifications-screen">
      <ConfirmDialog
        body={
          settings.applyDialog === 'type_default'
            ? t('settings.notifications.type_default_apply_body', { count: settings.affectedCount })
            : t('settings.notifications.auto_enable_apply_body', { count: settings.affectedCount })
        }
        cancelLabel={
          settings.applyDialog === 'type_default'
            ? t('settings.notifications.type_default_apply_new_only')
            : t('settings.notifications.auto_enable_apply_new_only')
        }
        cancelTestID="more-settings-notifications-apply-new-only"
        confirmLabel={
          settings.applyDialog === 'type_default'
            ? t('settings.notifications.type_default_apply_all')
            : t('settings.notifications.auto_enable_apply_all')
        }
        confirmTestID="more-settings-notifications-apply-all"
        onCancel={() => {
          settings.setApplyDialog(null);
        }}
        onConfirm={() => {
          void settings.confirmApplyDialog();
        }}
        testID="more-settings-notifications-apply-dialog"
        title={
          settings.applyDialog === 'type_default'
            ? t('settings.notifications.type_default_apply_title')
            : t('settings.notifications.auto_enable_apply_title')
        }
        visible={settings.applyDialog !== null}
      />
      <ConfirmDialog
        body={t('settings.notifications.device_push_blocked_mobile_body')}
        cancelLabel={t('misc.cancel')}
        cancelTestID="more-settings-device-push-blocked-cancel"
        confirmLabel={t('settings.notifications.open_system_settings')}
        confirmTestID="more-settings-device-push-blocked-open-settings"
        onCancel={() => {
          settings.setBlockedGuidanceVisible(false);
        }}
        onConfirm={() => {
          settings.setBlockedGuidanceVisible(false);
          void openSystemNotificationSettings().catch(() => {
            settings.setErrorMessageKey('errors.generic');
          });
        }}
        testID="more-settings-device-push-blocked-dialog"
        title={t('settings.notifications.device_push_blocked_title')}
        visible={settings.blockedGuidanceVisible}
      />
      <View style={styles.cardStack}>
        {settings.showDevicePushBanner ? (
          <WarningBanner
            actionLabel={t('settings.notifications.device_push_banner_action')}
            actionLoading={settings.devicePushBannerBusy}
            actionTestID="more-settings-device-push-banner-action"
            message={t('settings.notifications.device_push_banner_message')}
            onAction={() => {
              void settings.handleDevicePushBannerAction();
            }}
            testID="more-settings-device-push-banner"
          />
        ) : null}
        <Card padded={false} testID="more-settings-notification-when-subscribe-card">
          <View style={styles.cardIntro}>
            <Text style={styles.sectionHeading}>
              {t('settings.notifications.when_i_subscribe_section')}
            </Text>
          </View>
          <SettingsSwitchRow
            onValueChange={(nextValue) => {
              void settings.handleAutoEnableOnSubscribeToggle(nextValue);
            }}
            switchTestID="more-settings-notification-auto-enable-on-subscribe-switch"
            testID="more-settings-notification-auto-enable-on-subscribe"
            title={t('settings.notifications.auto_enable_on_subscribe')}
            value={settings.autoEnableOnSubscribe}
          >
            <SettingsRowDescription>
              {t('settings.notifications.auto_enable_on_subscribe_help')}
            </SettingsRowDescription>
          </SettingsSwitchRow>
        </Card>
        <Card padded={false} testID="more-settings-notification-types-card">
          <SettingsNavRow
            onPress={() => {
              navigation.navigate(MORE_STACK_ROUTES.MoreSettingsNotificationTypes);
            }}
            testID="more-settings-notification-types"
            title={t('settings.notifications.type_defaults_section')}
          />
        </Card>
        <Card padded={false} testID="more-settings-media-notifications-card">
          <SettingsNavRow
            onPress={() => {
              navigation.navigate(MORE_STACK_ROUTES.MoreSettingsNotificationMedia);
            }}
            testID="more-settings-notification-media"
            title={t('settings.notifications.media_notifications_section')}
          />
        </Card>
        <Card padded={false} testID="more-settings-system-notifications-card">
          <SettingsNavRow
            onPress={() => {
              navigation.navigate(MORE_STACK_ROUTES.MoreSettingsNotificationSystem);
            }}
            testID="more-settings-notification-system"
            title={t('settings.notifications.system_notifications_section')}
          />
        </Card>
      </View>
      {settings.errorMessageKey !== null ? (
        <Text style={[styles.warningText, styles.screenError]} testID="more-settings-error">
          {t(settings.errorMessageKey)}
        </Text>
      ) : null}
    </MobileScreenContainer>
  );
}
