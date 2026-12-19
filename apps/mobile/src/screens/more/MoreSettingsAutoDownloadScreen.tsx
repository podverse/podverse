import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import {
  OptionChipGroup,
  SettingsDependentGroup,
  SettingsNavRow,
  SettingsRowDescription,
  SettingsSwitchRow,
} from '../../components/form';
import { Card } from '../../components/primitives/Card';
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
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import {
  readAutoDownloadCatchUpLimit,
  readAutoDownloadGlobals,
  writeAutoDownloadAlbumOnSubscribe,
  writeAutoDownloadAllowAudio,
  writeAutoDownloadAllowVideo,
  writeAutoDownloadBackfillEnabled,
  writeAutoDownloadCellularDefaultEnabled,
  writeAutoDownloadDefaultEnabled,
  writeAutoDownloadMusicEnabled,
  writeAutoDownloadPodcastsEnabled,
  writeAutoDownloadPreferredFormat,
} from '../../prefs/downloadPrefs';
import { settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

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

export function MoreSettingsAutoDownloadScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const [globals, setGlobals] = useState<AutoDownloadGlobals>(DEFAULT_GLOBALS);
  const [catchUpLimit, setCatchUpLimit] = useState(DEFAULT_AUTO_DOWNLOAD_CATCH_UP_LIMIT);
  const [pendingGlobals, setPendingGlobals] = useState<AutoDownloadGlobals | null>(null);
  const [pendingWrite, setPendingWrite] = useState<(() => Promise<void>) | null>(null);
  const [affectedPodcasts, setAffectedPodcasts] = useState(0);
  const [affectedAlbums, setAffectedAlbums] = useState(0);

  const reloadGlobals = useCallback(async () => {
    const next = await readAutoDownloadGlobals();
    setGlobals(next);
  }, []);

  useEffect(() => {
    void reloadGlobals();
  }, [reloadGlobals]);

  useFocusEffect(
    useCallback(() => {
      void reloadGlobals();
      void readAutoDownloadCatchUpLimit().then(setCatchUpLimit);
    }, [reloadGlobals])
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardHeading: {
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        cardIntro: {
          gap: settingsCardInnerGap(tokens.spacing),
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.lg,
        },
        catchUpDescription: {
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        formatRow: {
          paddingBottom: tokens.spacing.md,
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.md,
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

  return (
    <MobileScreenContainer testID="more-settings-auto-download-screen">
      <SettingsDependentGroup
        parent={
          <Card padded={false} testID="more-settings-downloads-auto-download-master-card">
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
          </Card>
        }
        parentLabel={t('settings.downloads.auto_download_default')}
        testID="more-settings-downloads-auto-download-options"
      >
        {globals.masterEnabled ? (
          <>
            <Card padded={false} testID="more-settings-downloads-auto-download-channels-card">
              <View style={styles.cardIntro}>
                <Text style={styles.sectionHeading}>
                  {t('settings.downloads.auto_download_for')}
                </Text>
                <Text style={styles.sectionDescription}>
                  {t('settings.downloads.auto_download_for_help')}
                </Text>
              </View>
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
            </Card>

            <Card padded={false} testID="more-settings-downloads-auto-download-format-card">
              <View style={styles.cardIntro}>
                <Text style={styles.sectionHeading}>
                  {t('settings.downloads.auto_download_preferred_format')}
                </Text>
                <Text style={styles.sectionDescription}>
                  {t('settings.downloads.auto_download_preferred_format_help')}
                </Text>
              </View>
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
              >
                <SettingsRowDescription>
                  {t('settings.downloads.auto_download_allow_audio_description')}
                </SettingsRowDescription>
              </SettingsSwitchRow>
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
              >
                <SettingsRowDescription>
                  {t('settings.downloads.auto_download_allow_video_description')}
                </SettingsRowDescription>
              </SettingsSwitchRow>
            </Card>

            <Card padded={false} testID="more-settings-downloads-auto-download-network-card">
              <Text style={[styles.sectionHeading, styles.cardHeading]}>
                {t('settings.downloads.auto_download_network_heading')}
              </Text>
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
            </Card>

            <Card padded={false} testID="more-settings-downloads-auto-download-subscribe-card">
              <View style={styles.cardIntro}>
                <Text style={styles.sectionHeading}>
                  {t('settings.downloads.auto_download_subscribe_heading')}
                </Text>
                <Text style={styles.sectionDescription}>
                  {t('settings.downloads.auto_download_subscribe_help')}
                </Text>
              </View>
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
            </Card>

            {globals.backfillEnabled ? (
              <Card padded={false} testID="more-settings-downloads-backfill-count-card">
                <SettingsNavRow
                  onPress={() => {
                    navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoDownloadBackfill);
                  }}
                  subtitle={t('settings.downloads.auto_download_catch_up_count', {
                    count: globals.backfillCount,
                  })}
                  testID="more-settings-downloads-backfill-count"
                  title={t('settings.downloads.auto_download_backfill_count_label')}
                />
              </Card>
            ) : null}

            <Card padded={false} testID="more-settings-downloads-catch-up-card">
              <SettingsNavRow
                onPress={() => {
                  navigation.navigate(MORE_STACK_ROUTES.MoreSettingsAutoDownloadCatchUp);
                }}
                subtitle={t('settings.downloads.auto_download_catch_up_count', {
                  count: catchUpLimit,
                })}
                testID="more-settings-downloads-catch-up-limit"
                title={t('settings.downloads.auto_download_catch_up_label')}
              />
              <View style={styles.catchUpDescription}>
                <SettingsRowDescription>
                  {t('settings.downloads.auto_download_catch_up_description')}
                </SettingsRowDescription>
              </View>
            </Card>
          </>
        ) : null}
      </SettingsDependentGroup>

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
