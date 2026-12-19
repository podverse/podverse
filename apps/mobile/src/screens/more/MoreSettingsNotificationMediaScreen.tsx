import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { NotificationCategoryCards } from '../../components/settings/NotificationCategoryCards';
import { useAccountNotificationSettings } from '../../hooks/useAccountNotificationSettings';
import { MEDIA_NOTIFICATION_PREFERENCE_ROWS } from '../../lib/notifications/notificationPreferenceRows';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

export function MoreSettingsNotificationMediaScreen() {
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
    <MobileScreenContainer testID="more-settings-notification-media-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="more-settings-media-notifications-help-card">
          <View style={styles.cardIntro}>
            <Text style={styles.sectionHeading}>
              {t('settings.notifications.media_notifications_section')}
            </Text>
            <Text style={styles.sectionDescription}>
              {t('settings.notifications.media_notifications_section_help')}
            </Text>
          </View>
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
          rows={MEDIA_NOTIFICATION_PREFERENCE_ROWS}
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
