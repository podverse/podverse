import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { NotificationCategoryCards } from '../../components/settings/NotificationCategoryCards';
import { useAccountNotificationSettings } from '../../hooks/useAccountNotificationSettings';
import { SYSTEM_NOTIFICATION_PREFERENCE_ROWS } from '../../lib/notifications/notificationPreferenceRows';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

export function MoreSettingsNotificationSystemScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const settings = useAccountNotificationSettings();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardIntro: {
          gap: settingsCardInnerGap(tokens.spacing),
          padding: tokens.spacing.lg,
        },
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        pushRequirement: {
          ...typography.caption,
          color: themeStyles.textSecondary.color,
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.md,
        },
        screenError: {
          marginTop: tokens.spacing.sm,
        },
        sectionDescription: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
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
    <MobileScreenContainer testID="more-settings-notification-system-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="more-settings-system-notifications-help-card">
          <View style={styles.cardIntro}>
            <Text style={styles.sectionHeading}>
              {t('settings.notifications.system_notifications_section')}
            </Text>
            <Text style={styles.sectionDescription}>
              {t('settings.notifications.system_notifications_section_help')}
            </Text>
          </View>
          {settings.showPushRequirement ? (
            <Text
              style={styles.pushRequirement}
              testID="more-settings-notification-push-requirement"
            >
              {`* ${t(settings.pushRequirementKey)}`}
            </Text>
          ) : null}
        </Card>
        <NotificationCategoryCards
          devicePushState={settings.devicePushState}
          isAuthenticated={settings.isAuthenticated}
          notificationPreferences={settings.notificationPreferences}
          onLoginRequired={settings.showNotificationLoginAlert}
          onPreferenceToggle={(params) => {
            void settings.handleNotificationPreferenceToggle(params);
          }}
          pushDeliveryReady={settings.pushDeliveryReady}
          pushProvider={settings.pushProvider}
          pushRequirementKey={settings.pushRequirementKey}
          rows={SYSTEM_NOTIFICATION_PREFERENCE_ROWS}
          showPushRequirement={settings.showPushRequirement}
        />
      </View>
      {settings.errorMessageKey !== null ? (
        <Text style={[styles.warningText, styles.screenError]} testID="more-settings-error">
          {t(settings.errorMessageKey)}
        </Text>
      ) : null}
    </MobileScreenContainer>
  );
}
