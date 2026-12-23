import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DTOAccountNotificationPreference } from '@podverse/helpers';
import {
  getDefaultNotificationCategoryPreference,
  NotificationCategoryEnum,
} from '@podverse/helpers';
import type { DevicePushState } from '@podverse/helpers/notificationPush';

import type { NotificationPreferenceRow } from '../../lib/notifications/notificationPreferenceRows';
import { shouldSkipBannerForPush } from '../../notifications/bannerPushSkipPolicy';
import {
  getBannerNotificationCategoryEnabled,
  setBannerNotificationCategoryEnabled,
} from '../../prefs/bannerNotificationPrefs';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import { SettingsDependentGroup, SettingsSwitchRow } from '../form';
import { Card } from '../primitives/Card';

export type NotificationCategoryCardsProps = {
  rows: readonly NotificationPreferenceRow[];
  notificationPreferences: readonly DTOAccountNotificationPreference[];
  isAuthenticated: boolean;
  devicePushState: DevicePushState | null;
  pushDeliveryReady: boolean | null;
  pushProvider: 'fcm' | 'none' | 'unifiedpush';
  showPushRequirement: boolean;
  pushRequirementKey: string;
  onPreferenceToggle: (params: {
    category: NotificationCategoryEnum;
    channel: 'in_app' | 'push';
    enabled: boolean;
    forceInAppEnabled: boolean;
  }) => void;
  onLoginRequired: () => void;
};

/**
 * One card per category. Push and Banner rows stay in that card below the In-App switch while
 * In-App is on. Forced-on system categories keep those rows visible.
 */
export function NotificationCategoryCards({
  devicePushState,
  isAuthenticated,
  notificationPreferences,
  onLoginRequired,
  onPreferenceToggle,
  pushDeliveryReady,
  pushProvider,
  pushRequirementKey,
  rows,
  showPushRequirement,
}: NotificationCategoryCardsProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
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
        preferenceDescription: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
        preferenceHint: {
          ...typography.caption,
          color: themeStyles.textSecondary.color,
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.xs,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View style={styles.cardStack}>
      {rows.map((row) => {
        const preference =
          notificationPreferences.find((candidate) => candidate.category === row.category) ?? null;
        const defaultInApp = getDefaultNotificationCategoryPreference(row.category).in_app_enabled;
        const categoryEnabled = !isAuthenticated
          ? false
          : row.forceInAppEnabled
            ? true
            : (preference?.in_app_enabled ?? defaultInApp);
        const showOptionalChannels = categoryEnabled;
        const accountPushEnabled = preference?.push_enabled ?? false;
        const pushSwitchValue = accountPushEnabled && pushDeliveryReady === true;
        const pushDeliveryBlocksToggle = pushProvider !== 'fcm' && pushDeliveryReady !== true;
        const showPushAsterisk = showOptionalChannels && showPushRequirement;
        const bannerHiddenByPush = shouldSkipBannerForPush({
          category: row.category,
          devicePushState,
          pushEnabledByCategory: {
            [row.category]: accountPushEnabled,
          },
        });

        return (
          <Card
            key={row.category}
            padded={false}
            testID={`more-settings-notification-${row.category}-card`}
          >
            <View style={styles.cardIntro}>
              <Text style={styles.preferenceDescription}>{t(row.descriptionKey)}</Text>
            </View>
            <SettingsDependentGroup
              parent={
                <>
                  <SettingsSwitchRow
                    disabled={row.forceInAppEnabled}
                    onValueChange={(nextValue) => {
                      onPreferenceToggle({
                        category: row.category,
                        channel: 'in_app',
                        enabled: nextValue,
                        forceInAppEnabled: row.forceInAppEnabled,
                      });
                    }}
                    testID={`more-settings-notification-${row.category}`}
                    title={t(row.labelKey)}
                    value={categoryEnabled}
                  />
                  {row.category === NotificationCategoryEnum.ProductUpdate ? (
                    <Text style={styles.preferenceHint}>
                      {t('settings.notifications.product_update_enable_hint')}
                    </Text>
                  ) : null}
                </>
              }
              parentLabel={t(row.labelKey)}
              testID={`more-settings-notification-${row.category}-options`}
            >
              {showOptionalChannels ? (
                <>
                  <View testID={`more-settings-notification-${row.category}-push-card`}>
                    <SettingsSwitchRow
                      accessibilityHint={showPushAsterisk ? t(pushRequirementKey) : undefined}
                      disabled={!isAuthenticated || pushDeliveryBlocksToggle}
                      onValueChange={(nextValue) => {
                        onPreferenceToggle({
                          category: row.category,
                          channel: 'push',
                          enabled: nextValue,
                          forceInAppEnabled: row.forceInAppEnabled,
                        });
                      }}
                      testID={`more-settings-notification-${row.category}-push`}
                      title={t('settings.notifications.preference_push')}
                      titleMarker={showPushAsterisk ? '*' : undefined}
                      value={pushSwitchValue}
                    />
                  </View>
                  <View testID={`more-settings-banner-notification-${row.category}-card`}>
                    <SettingsSwitchRow
                      onValueChange={(next) => {
                        if (!isAuthenticated) {
                          onLoginRequired();
                          return;
                        }
                        void setBannerNotificationCategoryEnabled(row.category, next);
                      }}
                      switchTestID={`more-settings-banner-notification-${row.category}-switch`}
                      testID={`more-settings-banner-notification-${row.category}`}
                      title={t('settings.notifications.preference_banner')}
                      value={getBannerNotificationCategoryEnabled(row.category)}
                    />
                    {bannerHiddenByPush ? (
                      <Text style={styles.preferenceHint}>
                        {t('settings.notifications.preference_banner_push_hides')}
                      </Text>
                    ) : null}
                  </View>
                </>
              ) : null}
            </SettingsDependentGroup>
          </Card>
        );
      })}
    </View>
  );
}
