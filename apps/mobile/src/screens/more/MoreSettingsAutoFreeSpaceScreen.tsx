import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SettingsRowDescription, SettingsSwitchRow } from '../../components/form';
import { Card } from '../../components/primitives/Card';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { useDownloadStorage } from '../../downloads/useDownloads';
import {
  writeDownloadAutoDeleteOnDeviceLowEnabled,
  writeDownloadAutoDeleteOnLimitEnabled,
} from '../../prefs/downloadPrefs';
import { settingsCardGap } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';

export function MoreSettingsAutoFreeSpaceScreen() {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const storage = useDownloadStorage();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
      }),
    [tokens]
  );

  return (
    <MobileScreenContainer testID="more-settings-auto-free-space-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="more-settings-downloads-auto-limit-card">
          <SettingsSwitchRow
            onValueChange={(next) => {
              void writeDownloadAutoDeleteOnLimitEnabled(next).then(() => storage.reload());
            }}
            testID="more-settings-downloads-auto-limit"
            title={t('settings.downloads.auto_delete_on_limit')}
            value={storage.autoDeleteOnLimitEnabled}
          >
            <SettingsRowDescription>
              {t('settings.downloads.auto_delete_on_limit_description')}
            </SettingsRowDescription>
          </SettingsSwitchRow>
        </Card>
        <Card padded={false} testID="more-settings-downloads-auto-device-low-card">
          <SettingsSwitchRow
            onValueChange={(next) => {
              void writeDownloadAutoDeleteOnDeviceLowEnabled(next).then(() => storage.reload());
            }}
            testID="more-settings-downloads-auto-device-low"
            title={t('settings.downloads.auto_delete_on_device_low')}
            value={storage.autoDeleteOnDeviceLowEnabled}
          >
            <SettingsRowDescription>
              {t('settings.downloads.auto_delete_on_device_low_description')}
            </SettingsRowDescription>
          </SettingsSwitchRow>
        </Card>
      </View>
    </MobileScreenContainer>
  );
}
