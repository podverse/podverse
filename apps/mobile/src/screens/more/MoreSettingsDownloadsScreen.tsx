import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import {
  OptionChipGroup,
  SettingsDependentGroup,
  SettingsRowDescription,
  SettingsSwitchRow,
} from '../../components/form';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { ListRow } from '../../components/primitives/ListRow';
import { ProgressTrack } from '../../components/primitives/ProgressTrack';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { autoDownloadRepository } from '../../data/repositories/autoDownloadRepository';
import {
  applyAutoDownloadGlobalSideEffects,
  previouslyEnabledAutoDownloadIds,
} from '../../downloads/autoDownloadGlobalChange';
import { DEFAULT_AUTO_DOWNLOAD_CATCH_UP_LIMIT } from '../../downloads/autoDownloadPlanner';
import type {
  AutoDownloadGlobals,
  AutoDownloadPreferredFormat,
} from '../../downloads/autoDownloadSettings';
import { countInheritedAutoDownloadChanges } from '../../downloads/autoDownloadSettings';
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
  readAutoDownloadCatchUpLimit,
  readAutoDownloadGlobals,
  readChosenDownloadFolderSwitch,
  writeAutoDownloadAlbumOnSubscribe,
  writeAutoDownloadAllowAudio,
  writeAutoDownloadAllowVideo,
  writeAutoDownloadBackfillEnabled,
  writeAutoDownloadCellularDefaultEnabled,
  writeAutoDownloadDefaultEnabled,
  writeAutoDownloadMusicEnabled,
  writeAutoDownloadPodcastsEnabled,
  writeAutoDownloadPreferredFormat,
  writeChosenDownloadFolderEnabled,
  writeDownloadAutoDeleteOnDeviceLowEnabled,
  writeDownloadAutoDeleteOnLimitEnabled,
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

const DEFAULT_GLOBALS: AutoDownloadGlobals = {
  allowAudio: true,
  allowCellular: false,
  allowVideo: false,
  backfillCount: 1,
  backfillEnabled: true,
  downloadAlbumOnSubscribe: true,
  masterEnabled: false,
  musicEnabled: false,
  podcastsEnabled: true,
  preferredFormat: 'audio',
};

export function MoreSettingsDownloadsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const storage = useDownloadStorage();
  const [breakdown, setBreakdown] = useState<DownloadStorageBreakdown | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [globals, setGlobals] = useState<AutoDownloadGlobals>(DEFAULT_GLOBALS);
  const [catchUpLimit, setCatchUpLimit] = useState(DEFAULT_AUTO_DOWNLOAD_CATCH_UP_LIMIT);
  const [pendingGlobals, setPendingGlobals] = useState<AutoDownloadGlobals | null>(null);
  const [pendingWrite, setPendingWrite] = useState<(() => Promise<void>) | null>(null);
  const [affectedPodcasts, setAffectedPodcasts] = useState(0);
  const [affectedAlbums, setAffectedAlbums] = useState(0);
  const [chosenFolder, setChosenFolder] = useState({ enabled: false, visible: false });
  const [chosenFolderError, setChosenFolderError] = useState<string | null>(null);
  const chosenFolderWriteInFlightRef = useRef(false);

  const reloadBreakdown = useCallback(async () => {
    const next = await measureDownloadStorageBreakdown();
    setBreakdown(next);
  }, []);

  const reloadGlobals = useCallback(async () => {
    const next = await readAutoDownloadGlobals();
    setGlobals(next);
  }, []);

  useEffect(() => {
    void reloadGlobals();
    void readChosenDownloadFolderSwitch()
      .then((next) => {
        setChosenFolder(next);
      })
      .catch(() => {
        // A failed read leaves the switch hidden.
      });
  }, [reloadGlobals]);

  useFocusEffect(
    useCallback(() => {
      void reloadGlobals();
      void readAutoDownloadCatchUpLimit().then(setCatchUpLimit);
    }, [reloadGlobals])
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
        cardHeading: {
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        catchUp: {
          gap: tokens.spacing.xs,
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        chosenFolderError: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        formatRow: {
          paddingBottom: tokens.spacing.md,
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

  const commitGlobals = useCallback(
    async (next: AutoDownloadGlobals, write: () => Promise<void>) => {
      const previouslyEnabled = await previouslyEnabledAutoDownloadIds();
      await write();
      setGlobals(next);
      await applyAutoDownloadGlobalSideEffects(previouslyEnabled);
    },
    []
  );

  const requestGlobalChange = useCallback(
    async (next: AutoDownloadGlobals, write: () => Promise<void>) => {
      const records = await autoDownloadRepository.listResolved();
      const counts = countInheritedAutoDownloadChanges(records, globals, next);
      if (counts.podcasts + counts.albums === 0) {
        await commitGlobals(next, write);
        return;
      }
      setPendingGlobals(next);
      setPendingWrite(() => write);
      setAffectedPodcasts(counts.podcasts);
      setAffectedAlbums(counts.albums);
    },
    [commitGlobals, globals]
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
            <ListRow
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
          <Text style={[styles.sectionHeading, styles.cardHeading]}>
            {t('settings.downloads.auto_download_heading')}
          </Text>
          <SettingsDependentGroup
            parent={
              <SettingsSwitchRow
                onValueChange={(next) => {
                  void requestGlobalChange({ ...globals, masterEnabled: next }, () =>
                    writeAutoDownloadDefaultEnabled(next)
                  );
                }}
                switchTestID="more-settings-downloads-auto-download-default-switch"
                testID="more-settings-downloads-auto-download-default"
                title={t('settings.downloads.auto_download_default')}
                value={globals.masterEnabled}
              >
                <SettingsRowDescription>
                  {t('settings.downloads.auto_download_default_description')}
                </SettingsRowDescription>
              </SettingsSwitchRow>
            }
            parentLabel={t('settings.downloads.auto_download_default')}
            testID="more-settings-downloads-auto-download-options"
          >
            {globals.masterEnabled ? (
              <>
                <SettingsSwitchRow
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, podcastsEnabled: next }, () =>
                      writeAutoDownloadPodcastsEnabled(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-podcasts"
                  title={t('settings.downloads.auto_download_podcasts')}
                  value={globals.podcastsEnabled}
                />
                <SettingsSwitchRow
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, musicEnabled: next }, () =>
                      writeAutoDownloadMusicEnabled(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-music"
                  title={t('settings.downloads.auto_download_music')}
                  value={globals.musicEnabled}
                />
                <View style={styles.formatRow}>
                  <OptionChipGroup
                    onChange={(preferred: AutoDownloadPreferredFormat) => {
                      const next = {
                        ...globals,
                        allowAudio: preferred === 'audio' ? true : globals.allowAudio,
                        allowVideo: preferred === 'video' ? true : globals.allowVideo,
                        preferredFormat: preferred,
                      };
                      void requestGlobalChange(next, async () => {
                        await writeAutoDownloadPreferredFormat(preferred);
                        if (preferred === 'audio') {
                          await writeAutoDownloadAllowAudio(true);
                        } else {
                          await writeAutoDownloadAllowVideo(true);
                        }
                      });
                    }}
                    options={[
                      {
                        label: t('settings.downloads.auto_download_format_audio'),
                        testID: 'more-settings-downloads-auto-download-format-audio',
                        value: 'audio',
                      },
                      {
                        label: t('settings.downloads.auto_download_format_video'),
                        testID: 'more-settings-downloads-auto-download-format-video',
                        value: 'video',
                      },
                    ]}
                    testID="more-settings-downloads-auto-download-format"
                    value={globals.preferredFormat}
                  />
                </View>
                <SettingsSwitchRow
                  disabled={globals.preferredFormat === 'audio'}
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, allowAudio: next }, () =>
                      writeAutoDownloadAllowAudio(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-audio"
                  title={t('settings.downloads.auto_download_allow_audio')}
                  value={globals.allowAudio}
                />
                <SettingsSwitchRow
                  disabled={globals.preferredFormat === 'video'}
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, allowVideo: next }, () =>
                      writeAutoDownloadAllowVideo(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-video"
                  title={t('settings.downloads.auto_download_allow_video')}
                  value={globals.allowVideo}
                />
                <SettingsSwitchRow
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, allowCellular: next }, () =>
                      writeAutoDownloadCellularDefaultEnabled(next)
                    );
                  }}
                  switchTestID="more-settings-downloads-cellular-default-switch"
                  testID="more-settings-downloads-cellular-default"
                  title={t('settings.downloads.auto_download_cellular_default')}
                  value={globals.allowCellular}
                >
                  <SettingsRowDescription>
                    {t('settings.downloads.auto_download_cellular_default_description')}
                  </SettingsRowDescription>
                </SettingsSwitchRow>
                <SettingsSwitchRow
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, backfillEnabled: next }, () =>
                      writeAutoDownloadBackfillEnabled(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-backfill"
                  title={t('settings.downloads.auto_download_backfill')}
                  value={globals.backfillEnabled}
                >
                  <SettingsRowDescription>
                    {t('settings.downloads.auto_download_backfill_description')}
                  </SettingsRowDescription>
                </SettingsSwitchRow>
                {globals.backfillEnabled ? (
                  <View style={styles.catchUp}>
                    <ListRow
                      onPress={() => {
                        navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoDownloadBackfill);
                      }}
                      subtitle={t('settings.downloads.auto_download_catch_up_count', {
                        count: globals.backfillCount,
                      })}
                      testID="more-settings-downloads-backfill-count"
                      title={t('settings.downloads.auto_download_backfill_count_label')}
                    />
                  </View>
                ) : null}
                <SettingsSwitchRow
                  onValueChange={(next) => {
                    void requestGlobalChange({ ...globals, downloadAlbumOnSubscribe: next }, () =>
                      writeAutoDownloadAlbumOnSubscribe(next)
                    );
                  }}
                  testID="more-settings-downloads-auto-download-album"
                  title={t('settings.downloads.auto_download_album_on_subscribe')}
                  value={globals.downloadAlbumOnSubscribe}
                />
                <View style={styles.catchUp}>
                  <ListRow
                    onPress={() => {
                      navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoDownloadCatchUp);
                    }}
                    subtitle={t('settings.downloads.auto_download_catch_up_count', {
                      count: catchUpLimit,
                    })}
                    testID="more-settings-downloads-catch-up-limit"
                    title={t('settings.downloads.auto_download_catch_up_label')}
                  />
                  <SettingsRowDescription>
                    {t('settings.downloads.auto_download_catch_up_description')}
                  </SettingsRowDescription>
                </View>
              </>
            ) : null}
          </SettingsDependentGroup>
        </Card>

        <Card padded={false} testID="more-settings-downloads-auto-free-card">
          <Text style={[styles.sectionHeading, styles.cardHeading]}>
            {t('settings.downloads.auto_free_heading')}
          </Text>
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

      <ConfirmDialog
        body={t('settings.downloads.auto_download_inherit_confirm_body', {
          albums: affectedAlbums,
          podcasts: affectedPodcasts,
        })}
        cancelLabel={t('misc.cancel')}
        cancelTestID="more-settings-downloads-inherit-cancel"
        confirmLabel={t('misc.continue')}
        confirmTestID="more-settings-downloads-inherit-continue"
        onCancel={() => {
          setPendingGlobals(null);
          setPendingWrite(null);
        }}
        onConfirm={() => {
          const next = pendingGlobals;
          const write = pendingWrite;
          setPendingGlobals(null);
          setPendingWrite(null);
          if (next === null || write === null) {
            return;
          }
          void commitGlobals(next, write);
        }}
        testID="more-settings-downloads-inherit-dialog"
        title={t('settings.downloads.auto_download_inherit_confirm_title')}
        visible={pendingGlobals !== null}
      />
    </MobileScreenContainer>
  );
}
