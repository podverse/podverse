import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { SettingsNavRow, SettingsRowDescription, SettingsSwitchRow } from '../../components/form';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { ProgressTrack } from '../../components/primitives/ProgressTrack';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { downloadManager } from '../../downloads/downloadManager';
import { formatDownloadBytes } from '../../downloads/downloadQuota';
import {
  type DownloadStorageBreakdown,
  measureDownloadStorageBreakdown,
} from '../../downloads/downloadStorageStats';
import { downloadStore } from '../../downloads/downloadStore';
import { useDownloadStorage } from '../../downloads/useDownloads';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import {
  isDownloadQuotaUnlimited,
  readAutoDownloadGlobals,
  readChosenDownloadFolderSwitch,
  writeChosenDownloadFolderEnabled,
} from '../../prefs/downloadPrefs';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

type StorageMeterProps = {
  label: string;
  usedLabel: string;
  /** 0–1 fill when this bucket has a real cap. Omit the track when there is no upper bound. */
  ratio?: number;
  testID?: string;
};

function StorageMeter({ label, usedLabel, ratio, testID }: StorageMeterProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        label: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          marginBottom: tokens.spacing.xs,
        },
        value: {
          ...typography.title,
          color: themeStyles.textPrimary.color,
          marginBottom: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} testID={testID === undefined ? undefined : `${testID}-value`}>
        {usedLabel}
      </Text>
      {ratio !== undefined ? (
        <ProgressTrack
          fillTestID={testID === undefined ? undefined : `${testID}-fill`}
          height={6}
          ratio={ratio}
          testID={testID === undefined ? undefined : `${testID}-track`}
        />
      ) : null}
    </View>
  );
}

export function MoreSettingsDownloadsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const storage = useDownloadStorage();
  const [breakdown, setBreakdown] = useState<DownloadStorageBreakdown | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [autoDownloadOn, setAutoDownloadOn] = useState(false);
  const [chosenFolder, setChosenFolder] = useState({ enabled: false, visible: false });
  const [chosenFolderError, setChosenFolderError] = useState<string | null>(null);
  const chosenFolderWriteInFlightRef = useRef(false);

  const reloadBreakdown = useCallback(async () => {
    const next = await measureDownloadStorageBreakdown();
    setBreakdown(next);
  }, []);

  const reloadAutoDownload = useCallback(async () => {
    const next = await readAutoDownloadGlobals();
    setAutoDownloadOn(next.masterEnabled);
  }, []);

  useEffect(() => {
    void reloadAutoDownload();
    void readChosenDownloadFolderSwitch()
      .then((next) => {
        setChosenFolder(next);
      })
      .catch(() => {
        // A failed read leaves the switch hidden.
      });
  }, [reloadAutoDownload]);

  useFocusEffect(
    useCallback(() => {
      void reloadAutoDownload();
    }, [reloadAutoDownload])
  );

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    void reloadBreakdown();

    const unsubscribe = downloadStore.subscribe(() => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        void reloadBreakdown();
      }, 400);
    });

    return () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      unsubscribe();
    };
  }, [reloadBreakdown]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        chosenFolderError: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        packedCard: {
          gap: settingsCardInnerGap(tokens.spacing),
          padding: tokens.spacing.lg,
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
        storageBlock: {
          position: 'relative',
        },
        storageMeters: {
          gap: settingsCardInnerGap(tokens.spacing),
        },
        storagePending: {
          opacity: 0,
        },
        storageSpinner: {
          ...StyleSheet.absoluteFill,
          alignItems: 'center',
          justifyContent: 'center',
        },
      }),
    [themeStyles, tokens]
  );

  const handleChosenFolderChange = useCallback(
    (next: boolean) => {
      if (chosenFolderWriteInFlightRef.current) {
        return;
      }
      chosenFolderWriteInFlightRef.current = true;
      void writeChosenDownloadFolderEnabled(next)
        .then(() => {
          setChosenFolder((current) => ({ enabled: next, visible: current.visible }));
          setChosenFolderError(null);
        })
        .catch(() => {
          setChosenFolderError(t('settings.downloads.chosen_folder_save_failed'));
        })
        .finally(() => {
          chosenFolderWriteInFlightRef.current = false;
        });
    },
    [t]
  );

  const quotaLabel = isDownloadQuotaUnlimited(storage.quotaBytes)
    ? t('settings.downloads.unlimited')
    : formatDownloadBytes(storage.quotaBytes);

  const mediaHasCap = !isDownloadQuotaUnlimited(storage.quotaBytes) && storage.quotaBytes > 0;
  const limitRatio = mediaHasCap
    ? Math.min(1, (breakdown?.downloadsBytes ?? 0) / storage.quotaBytes)
    : undefined;

  const deviceRatio =
    breakdown !== null && breakdown.deviceTotalBytes > 0
      ? Math.min(1, breakdown.deviceUsedBytes / breakdown.deviceTotalBytes)
      : undefined;
  const storagePending = breakdown === null;
  const storagePlaceholder = '\u00a0';
  const deviceMeterRatio =
    storagePending || deviceRatio !== undefined ? (deviceRatio ?? 0) : undefined;
  const mediaMeterRatio = storagePending || mediaHasCap ? (limitRatio ?? 0) : undefined;
  const deviceUsedLabel =
    breakdown === null
      ? storagePlaceholder
      : `${formatDownloadBytes(breakdown.deviceUsedBytes)} / ${formatDownloadBytes(
          breakdown.deviceTotalBytes
        )}`;
  const mediaUsedLabel =
    breakdown === null
      ? storagePlaceholder
      : `${formatDownloadBytes(breakdown.downloadsBytes)} / ${quotaLabel}`;
  const appDataUsedLabel =
    breakdown === null ? storagePlaceholder : formatDownloadBytes(breakdown.appDataBytes);
  const cacheUsedLabel =
    breakdown === null ? storagePlaceholder : formatDownloadBytes(breakdown.cacheBytes);

  return (
    <MobileScreenContainer testID="more-settings-downloads-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="more-settings-downloads-storage-card">
          <View style={styles.packedCard}>
            <Text style={styles.sectionHeading}>{t('settings.downloads.storage_heading')}</Text>
            <View style={styles.storageBlock}>
              <View
                accessibilityElementsHidden={storagePending}
                importantForAccessibility={storagePending ? 'no-hide-descendants' : 'auto'}
                pointerEvents={storagePending ? 'none' : 'auto'}
                style={storagePending ? styles.storagePending : undefined}
              >
                <View style={styles.storageMeters}>
                  <StorageMeter
                    label={t('settings.downloads.device_storage')}
                    ratio={deviceMeterRatio}
                    testID={storagePending ? undefined : 'settings-downloads-device'}
                    usedLabel={deviceUsedLabel}
                  />
                  <StorageMeter
                    label={t('settings.downloads.downloaded_media')}
                    ratio={mediaMeterRatio}
                    testID={storagePending ? undefined : 'settings-downloads-media'}
                    usedLabel={mediaUsedLabel}
                  />
                  <StorageMeter
                    label={t('settings.downloads.app_data')}
                    testID={storagePending ? undefined : 'settings-downloads-app-data'}
                    usedLabel={appDataUsedLabel}
                  />
                  <StorageMeter
                    label={t('settings.downloads.cache')}
                    testID={storagePending ? undefined : 'settings-downloads-cache'}
                    usedLabel={cacheUsedLabel}
                  />
                </View>
              </View>
              {storagePending ? (
                <View style={styles.storageSpinner} testID="settings-downloads-storage-loading">
                  <ActivityIndicator
                    accessibilityLabel={t('misc.loading')}
                    color={themeStyles.buttonPrimary.backgroundColor}
                  />
                </View>
              ) : null}
            </View>
            <SettingsNavRow
              inset={false}
              onPress={() => {
                navigation.navigate(MORE_STACK_ROUTES.MoreSettingsDownloadLimit);
              }}
              subtitle={quotaLabel}
              testID="more-settings-downloads-limit"
              title={t('settings.downloads.limit_label')}
            />
          </View>
        </Card>

        {chosenFolder.visible ? (
          <Card padded={false} testID="more-settings-downloads-chosen-folder">
            <SettingsSwitchRow
              onValueChange={handleChosenFolderChange}
              switchTestID="more-settings-downloads-chosen-folder-switch"
              testID="more-settings-downloads-chosen-folder-row"
              title={t('settings.downloads.chosen_folder')}
              value={chosenFolder.enabled}
            >
              <SettingsRowDescription>
                {t('settings.downloads.chosen_folder_description')}
              </SettingsRowDescription>
            </SettingsSwitchRow>
            {chosenFolderError !== null ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.chosenFolderError}
                testID="more-settings-downloads-chosen-folder-error"
              >
                {chosenFolderError}
              </Text>
            ) : null}
          </Card>
        ) : null}

        <Card padded={false} testID="more-settings-downloads-auto-download-card">
          <SettingsNavRow
            onPress={() => {
              navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoDownload);
            }}
            subtitle={autoDownloadOn ? t('misc.on') : t('misc.off')}
            testID="more-settings-downloads-auto-download"
            title={t('settings.downloads.auto_download_heading')}
          />
        </Card>

        <Card padded={false} testID="more-settings-downloads-auto-free-card">
          <SettingsNavRow
            onPress={() => {
              navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoFreeSpace);
            }}
            testID="more-settings-downloads-auto-free"
            title={t('settings.downloads.auto_free_heading')}
          />
        </Card>

        <Card padded={false} testID="more-settings-downloads-delete-all-card">
          <View style={styles.packedCard}>
            <Text style={styles.sectionHeading}>{t('settings.downloads.delete_all_heading')}</Text>
            <Text style={styles.sectionDescription}>
              {t('settings.downloads.delete_all_description')}
            </Text>
            <Button
              fullWidth
              label={t('settings.downloads.delete_all')}
              onPress={() => {
                setConfirmVisible(true);
              }}
              size="form"
              testID="more-settings-downloads-delete-all"
              variant="danger"
            />
          </View>
        </Card>
      </View>

      <ConfirmDialog
        body={t('settings.downloads.delete_all_confirm_body')}
        cancelLabel={t('misc.cancel')}
        cancelTestID="more-settings-downloads-delete-all-cancel"
        confirmLabel={t('settings.downloads.delete_all')}
        confirmTestID="more-settings-downloads-delete-all-confirm"
        onCancel={() => {
          setConfirmVisible(false);
        }}
        onConfirm={() => {
          setConfirmVisible(false);
          void downloadManager.removeAll();
        }}
        testID="more-settings-downloads-delete-all-dialog"
        title={t('settings.downloads.delete_all_confirm_title')}
        visible={confirmVisible}
      />
    </MobileScreenContainer>
  );
}
