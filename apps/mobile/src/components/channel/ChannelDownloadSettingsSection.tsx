import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type {
  ChannelAutoDownloadRecord,
  ChannelAutoDownloadSource,
} from '../../data/repositories/autoDownloadRepository';
import { autoDownloadRepository } from '../../data/repositories/autoDownloadRepository';
import { runAutoDownloadBackfill } from '../../downloads/autoDownloadEvaluate';
import { syncAutoDownloadRegistrationNow } from '../../downloads/autoDownloadRegistrationSync';
import type {
  AutoDownloadChannelKind,
  AutoDownloadChannelOverride,
  AutoDownloadPreferredFormat,
} from '../../downloads/autoDownloadSettings';
import {
  autoDownloadOverrideIsCustom,
  clampAutoDownloadBackfillCount,
  EMPTY_AUTO_DOWNLOAD_OVERRIDE,
} from '../../downloads/autoDownloadSettings';
import {
  enqueueChannelDownloadAll,
  planChannelDownloadAll,
  skippedDownloadAllTotal,
} from '../../downloads/channelDownloadAll';
import { downloadManager } from '../../downloads/downloadManager';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ConfirmDialog } from '../feedback/ConfirmDialog';
import { OptionChipGroup, SettingsGroup, SettingsRowDescription, SettingsSwitchRow } from '../form';
import { Button } from '../primitives/Button';
import { Card } from '../primitives/Card';
import { ListRow } from '../primitives/ListRow';

export type ChannelDownloadSettingsSectionProps = {
  channelIdText: string | null;
  channelKind: AutoDownloadChannelKind;
  source: ChannelAutoDownloadSource;
  /**
   * Prefix for testIDs (`podcast-detail`, `album-detail`, `artist-detail`, `add-by-rss-home`) so
   * each screen keeps its own Maestro locators.
   */
  testIDPrefix: string;
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    actions: {
      gap: tokens.spacing.sm,
      padding: tokens.spacing.lg,
    },
    cardIntro: {
      gap: settingsCardInnerGap(tokens.spacing),
      paddingHorizontal: tokens.spacing.lg,
      paddingTop: tokens.spacing.lg,
    },
    cardStack: {
      gap: settingsCardGap(tokens.spacing),
    },
    formatRow: {
      paddingBottom: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.lg,
      paddingTop: tokens.spacing.md,
    },
    listRowInset: {
      paddingHorizontal: tokens.spacing.lg,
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
    sectionSpaced: {
      marginTop: settingsCardGap(tokens.spacing),
    },
  });

/**
 * Per-channel download settings. Podcasts and albums inherit the matching global, with override,
 * reset, Download all, and Delete all. Artists offer Download all and Delete all only. Add by RSS
 * feeds use the feed URL as `channelIdText`.
 */
export function ChannelDownloadSettingsSection({
  channelIdText,
  channelKind,
  source,
  testIDPrefix,
}: ChannelDownloadSettingsSectionProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [record, setRecord] = useState<ChannelAutoDownloadRecord | null>(null);
  const [downloadAllVisible, setDownloadAllVisible] = useState(false);
  const [downloadAllCount, setDownloadAllCount] = useState(0);
  const [downloadAllSkipped, setDownloadAllSkipped] = useState(0);
  const [deleteAllVisible, setDeleteAllVisible] = useState(false);

  const reloadAutoDownload = useCallback(async () => {
    if (channelIdText === null) {
      setRecord(null);
      return;
    }
    const next = await autoDownloadRepository.getByChannelIdText(channelIdText);
    setRecord(next);
  }, [channelIdText]);

  useFocusEffect(
    useCallback(() => {
      void reloadAutoDownload();
    }, [reloadAutoDownload])
  );

  const writeOverride = useCallback(
    async (override: AutoDownloadChannelOverride) => {
      if (channelIdText === null || record === null) {
        return;
      }
      const wasEnabled = record.enabled;
      const next = await autoDownloadRepository.upsertOverride({
        channelIdText,
        channelKind,
        override,
        source,
      });
      setRecord(next);
      if (!wasEnabled && next.enabled) {
        void runAutoDownloadBackfill(channelIdText);
      }
      void syncAutoDownloadRegistrationNow();
    },
    [channelIdText, channelKind, record, source]
  );

  const showAutoDownload = channelKind !== 'artists' && record !== null;
  const custom = record !== null && autoDownloadOverrideIsCustom(record.override);

  const openDownloadAll = (): void => {
    if (channelIdText === null) {
      return;
    }
    void planChannelDownloadAll(channelIdText).then((plan) => {
      setDownloadAllCount(plan.downloadable.length);
      setDownloadAllSkipped(skippedDownloadAllTotal(plan.skipped));
      setDownloadAllVisible(true);
    });
  };

  return (
    <>
      {showAutoDownload && record !== null ? (
        <SettingsGroup
          spaced
          testID={`${testIDPrefix}-settings-auto-download-card`}
          title={t('nav.tab.downloads')}
        >
          <SettingsSwitchRow
            accessibilityLabel={t('features.download.auto_download')}
            onValueChange={(nextValue) => {
              void writeOverride({ ...record.override, enabled: nextValue });
            }}
            testID={`${testIDPrefix}-settings-auto-download`}
            title={t('features.download.auto_download')}
            value={record.enabled}
          >
            <SettingsRowDescription>
              {custom
                ? t('settings.downloads.auto_download_custom')
                : t('settings.downloads.auto_download_using_default')}
            </SettingsRowDescription>
          </SettingsSwitchRow>
        </SettingsGroup>
      ) : (
        <SettingsGroup spaced title={t('nav.tab.downloads')}>
          <View style={styles.actions}>
            <Button
              fullWidth
              label={t('settings.downloads.download_all')}
              onPress={openDownloadAll}
              size="form"
              testID={`${testIDPrefix}-settings-download-all`}
              variant="secondary"
            />
            <Button
              fullWidth
              label={t('settings.downloads.delete_all_channel')}
              onPress={() => {
                setDeleteAllVisible(true);
              }}
              size="form"
              testID={`${testIDPrefix}-settings-delete-all-downloads`}
              variant="danger"
            />
          </View>
        </SettingsGroup>
      )}
      {showAutoDownload && record !== null && record.enabled ? (
        <View
          style={[styles.cardStack, styles.sectionSpaced]}
          testID={`${testIDPrefix}-settings-auto-download-options`}
        >
          {custom ? (
            <Card padded={false}>
              <View style={styles.listRowInset}>
                <ListRow
                  onPress={() => {
                    void writeOverride(EMPTY_AUTO_DOWNLOAD_OVERRIDE);
                  }}
                  testID={`${testIDPrefix}-settings-auto-download-reset`}
                  title={t('settings.downloads.auto_download_reset')}
                />
              </View>
            </Card>
          ) : null}
          <Card padded={false} testID={`${testIDPrefix}-settings-auto-download-format-card`}>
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
                  void writeOverride({ ...record.override, preferredFormat: preferred });
                }}
                options={[
                  {
                    label: t('settings.downloads.auto_download_format_audio'),
                    testID: `${testIDPrefix}-settings-auto-download-format-audio`,
                    value: 'audio',
                  },
                  {
                    label: t('settings.downloads.auto_download_format_video'),
                    testID: `${testIDPrefix}-settings-auto-download-format-video`,
                    value: 'video',
                  },
                ]}
                testID={`${testIDPrefix}-settings-auto-download-format`}
                value={record.resolved.preferredFormat}
              />
            </View>
            <SettingsSwitchRow
              accessibilityHint={t('settings.dependent_of', {
                parent: t('features.download.auto_download'),
              })}
              disabled={record.resolved.preferredFormat === 'audio'}
              onValueChange={(nextValue) => {
                void writeOverride({ ...record.override, allowAudio: nextValue });
              }}
              testID={`${testIDPrefix}-settings-auto-download-audio`}
              title={t('settings.downloads.auto_download_allow_audio')}
              value={record.resolved.allowAudio}
            >
              <SettingsRowDescription>
                {t('settings.downloads.auto_download_allow_audio_description')}
              </SettingsRowDescription>
            </SettingsSwitchRow>
            <SettingsSwitchRow
              accessibilityHint={t('settings.dependent_of', {
                parent: t('features.download.auto_download'),
              })}
              disabled={record.resolved.preferredFormat === 'video'}
              onValueChange={(nextValue) => {
                void writeOverride({ ...record.override, allowVideo: nextValue });
              }}
              testID={`${testIDPrefix}-settings-auto-download-video`}
              title={t('settings.downloads.auto_download_allow_video')}
              value={record.resolved.allowVideo}
            >
              <SettingsRowDescription>
                {t('settings.downloads.auto_download_allow_video_description')}
              </SettingsRowDescription>
            </SettingsSwitchRow>
          </Card>
          <Card padded={false}>
            <SettingsSwitchRow
              accessibilityHint={t('settings.dependent_of', {
                parent: t('features.download.auto_download'),
              })}
              onValueChange={(nextValue) => {
                void writeOverride({ ...record.override, allowCellular: nextValue });
              }}
              testID={`${testIDPrefix}-settings-auto-download-cellular`}
              title={t('features.download.auto_download_cellular')}
              value={record.resolved.allowCellular}
            />
          </Card>
          <Card padded={false}>
            {channelKind === 'podcasts' ? (
              <View style={styles.listRowInset}>
                <ListRow
                  onPress={() => {
                    const nextCount = clampAutoDownloadBackfillCount(
                      record.resolved.backfillCount >= 20 ? 1 : record.resolved.backfillCount + 1
                    );
                    void writeOverride({ ...record.override, backfillCount: nextCount });
                  }}
                  subtitle={t('settings.downloads.auto_download_catch_up_count', {
                    count: record.resolved.backfillCount,
                  })}
                  testID={`${testIDPrefix}-settings-auto-download-backfill`}
                  title={t('settings.downloads.auto_download_backfill_count_label')}
                />
              </View>
            ) : (
              <SettingsSwitchRow
                accessibilityHint={t('settings.dependent_of', {
                  parent: t('features.download.auto_download'),
                })}
                onValueChange={(nextValue) => {
                  void writeOverride({
                    ...record.override,
                    downloadAlbumOnSubscribe: nextValue,
                  });
                }}
                testID={`${testIDPrefix}-settings-auto-download-album`}
                title={t('settings.downloads.auto_download_album_on_subscribe')}
                value={record.resolved.downloadAlbumOnSubscribe}
              />
            )}
          </Card>
        </View>
      ) : null}
      {showAutoDownload ? (
        <View style={styles.sectionSpaced}>
          <Card padded={false}>
            <View style={styles.actions}>
              <Button
                fullWidth
                label={t('settings.downloads.download_all')}
                onPress={openDownloadAll}
                size="form"
                testID={`${testIDPrefix}-settings-download-all`}
                variant="secondary"
              />
              <Button
                fullWidth
                label={t('settings.downloads.delete_all_channel')}
                onPress={() => {
                  setDeleteAllVisible(true);
                }}
                size="form"
                testID={`${testIDPrefix}-settings-delete-all-downloads`}
                variant="danger"
              />
            </View>
          </Card>
        </View>
      ) : null}

      <ConfirmDialog
        body={
          downloadAllSkipped > 0
            ? t('settings.downloads.download_all_confirm_body_skipped', {
                count: downloadAllCount,
                skipped: downloadAllSkipped,
              })
            : t('settings.downloads.download_all_confirm_body', { count: downloadAllCount })
        }
        cancelLabel={t('misc.cancel')}
        cancelTestID={`${testIDPrefix}-settings-download-all-cancel`}
        confirmLabel={t('settings.downloads.download_all')}
        confirmTestID={`${testIDPrefix}-settings-download-all-confirm`}
        onCancel={() => {
          setDownloadAllVisible(false);
        }}
        onConfirm={() => {
          setDownloadAllVisible(false);
          if (channelIdText !== null) {
            void enqueueChannelDownloadAll(channelIdText);
          }
        }}
        testID={`${testIDPrefix}-settings-download-all-dialog`}
        title={t('settings.downloads.download_all_confirm_title')}
        visible={downloadAllVisible}
      />

      <ConfirmDialog
        body={t('settings.downloads.delete_all_channel_confirm_body')}
        cancelLabel={t('misc.cancel')}
        cancelTestID={`${testIDPrefix}-settings-delete-all-downloads-cancel`}
        confirmLabel={t('settings.downloads.delete_all_channel')}
        confirmTestID={`${testIDPrefix}-settings-delete-all-downloads-confirm`}
        onCancel={() => {
          setDeleteAllVisible(false);
        }}
        onConfirm={() => {
          setDeleteAllVisible(false);
          if (channelIdText !== null) {
            void downloadManager.removeAllForChannel(channelIdText);
          }
        }}
        testID={`${testIDPrefix}-settings-delete-all-downloads-dialog`}
        title={t('settings.downloads.delete_all_channel_confirm_title')}
        visible={deleteAllVisible}
      />
    </>
  );
}
