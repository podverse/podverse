import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { SettingsSwitchRow } from '../../components/form';
import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { useAccountNotificationSettings } from '../../hooks/useAccountNotificationSettings';
import { NOTIFICATION_TYPE_ROWS } from '../../lib/notifications/notificationTypeRows';
import { settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

export function MoreSettingsNotificationTypesScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const settings = useAccountNotificationSettings();

  const styles = useMemo(
    () =>
      StyleSheet.create({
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
        typeDefaults: {
          gap: settingsCardInnerGap(tokens.spacing),
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        warningText: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <MobileScreenContainer testID="more-settings-notification-types-screen">
      <ConfirmDialog
        body={t('settings.notifications.type_default_apply_body', {
          count: settings.affectedCount,
        })}
        cancelLabel={t('settings.notifications.type_default_apply_new_only')}
        cancelTestID="more-settings-notifications-apply-new-only"
        confirmLabel={t('settings.notifications.type_default_apply_all')}
        confirmTestID="more-settings-notifications-apply-all"
        onCancel={() => {
          settings.setApplyDialog(null);
        }}
        onConfirm={() => {
          void settings.confirmApplyDialog();
        }}
        testID="more-settings-notifications-apply-dialog"
        title={t('settings.notifications.type_default_apply_title')}
        visible={settings.applyDialog === 'type_default'}
      />
      <Card padded={false} testID="more-settings-notification-types-defaults-card">
        <View style={styles.typeDefaults}>
          <Text style={styles.sectionHeading}>
            {t('settings.notifications.type_defaults_section')}
          </Text>
          <Text style={styles.sectionDescription}>
            {t('settings.notifications.type_defaults_section_help')}
          </Text>
        </View>
        {NOTIFICATION_TYPE_ROWS.map((row) => (
          <SettingsSwitchRow
            key={row.type}
            onValueChange={(nextValue) => {
              void settings.handleNotificationTypeDefaultToggle(row.type, nextValue);
            }}
            testID={`more-settings-notification-type-default-${row.type}`}
            title={t(row.labelKey)}
            value={settings.enabledDefaultTypes.has(row.type)}
          />
        ))}
      </Card>
      {settings.errorMessageKey !== null ? (
        <Text style={[styles.warningText, styles.screenError]} testID="more-settings-error">
          {t(settings.errorMessageKey)}
        </Text>
      ) : null}
    </MobileScreenContainer>
  );
}
