import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { DTOChannel } from '@podverse/helpers';

import { requestWithMobileAuthRefresh } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import type { ChannelAutoDownloadRecord } from '../../data/repositories/autoDownloadRepository';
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
import type { ChannelNotificationsState } from '../../hooks/useChannelNotifications';
import { bindTranslate } from '../../i18n/bindTranslate';
import { NOTIFICATION_TYPE_ROWS } from '../../lib/notifications/notificationTypeRows';
import { handleRateLimitMessage } from '../../lib/rateLimit/handleRateLimitMessage';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { screenBodyInsets, settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ConfirmDialog } from '../feedback/ConfirmDialog';
import { OptionChipGroup, SettingsGroup, SettingsRowDescription, SettingsSwitchRow } from '../form';
import { Button } from '../primitives/Button';
import { Card } from '../primitives/Card';
import { ListRow } from '../primitives/ListRow';
import { ChannelFeedSettingsGroup } from './ChannelFeedSettingsGroup';
import { useFeedParseStatusLines } from './useFeedParseStatusLines';

export type ChannelSettingsPaneProps = {
  channel: DTOChannel | null;
  notifications: ChannelNotificationsState;
  /**
   * Prefix for testIDs (`podcast-detail`, `album-detail`, `artist-detail`) so each screen keeps
   * its own Maestro locators.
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
    feedInner: {
      gap: settingsCardInnerGap(tokens.spacing),
      padding: tokens.spacing.lg,
    },
    formatRow: {
      paddingBottom: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.lg,
      paddingTop: tokens.spacing.md,
    },
    listRowInset: {
      paddingHorizontal: tokens.spacing.lg,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      ...screenBodyInsets(tokens.spacing),
      paddingBottom: tokens.spacing.xl,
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

const channelKindFromPrefix = (testIDPrefix: string): AutoDownloadChannelKind => {
  if (testIDPrefix.startsWith('album')) {
    return 'albums';
  }
  if (testIDPrefix.startsWith('artist')) {
    return 'artists';
  }
  return 'podcasts';
};

/**
 * Grouped channel settings for podcast, album, and artist detail. Section titles sit above each
 * card; rows share one inset. Check feed needs an account, so a signed-out press opens the login
 * gate. Auto download is device-local and works signed out. Artist panes offer download-all and
 * delete-all only.
 */
export function ChannelSettingsPane({
  channel,
  notifications,
  testIDPrefix,
}: ChannelSettingsPaneProps) {
  const { t } = useTranslation();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const styles = useThemedStyles(createStyles);
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();
  const [feedNotice, setFeedNotice] = useState<string | null>(null);
  const [isCheckingFeed, setIsCheckingFeed] = useState(false);
  const [record, setRecord] = useState<ChannelAutoDownloadRecord | null>(null);
  const [downloadAllVisible, setDownloadAllVisible] = useState(false);
  const [downloadAllCount, setDownloadAllCount] = useState(0);
  const [downloadAllSkipped, setDownloadAllSkipped] = useState(0);
  const [deleteAllVisible, setDeleteAllVisible] = useState(false);

  const isSignedIn = status === 'authenticated';
  const feed = channel?.feed ?? null;
  const channelIdText = channel?.id_text ?? null;
  const channelKind = channelKindFromPrefix(testIDPrefix);
  const feedLog = feed?.feed_log;
  const feedStatusLines = useFeedParseStatusLines(
    feedLog === undefined
      ? null
      : {
          lastFailedParseTime: feedLog.last_failed_parse_time,
          lastFinishedParseTime: feedLog.last_finished_parse_time,
        }
  );

  const authContext = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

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
        source: record.source,
      });
      setRecord(next);
      if (!wasEnabled && next.enabled) {
        void runAutoDownloadBackfill(channelIdText);
      }
      void syncAutoDownloadRegistrationNow();
    },
    [channelIdText, channelKind, record]
  );

  const handleCheckFeedForUpdates = useCallback(async () => {
    if (isCheckingFeed) {
      return;
    }

    if (!isSignedIn) {
      openGate('needs_account');
      return;
    }

    if (feed === null) {
      setFeedNotice(t('errors.generic'));
      return;
    }

    setIsCheckingFeed(true);
    setFeedNotice(null);
    try {
      await requestWithMobileAuthRefresh(authContext, async (api) =>
        api.reqMQRSSRefreshOnDemand({
          podcast_index_id: feed.podcast_index_id,
          url: feed.url,
        })
      );
      setFeedNotice(t('settings.feed.check_feed_added_to_queue'));
    } catch (error) {
      if (handleGateError(error)) {
        return;
      }
      const rateLimitMessage = handleRateLimitMessage(error, bindTranslate(t));
      setFeedNotice(rateLimitMessage ?? t('errors.generic'));
    } finally {
      setIsCheckingFeed(false);
    }
  }, [authContext, feed, handleGateError, isCheckingFeed, isSignedIn, openGate, t]);

  const showFeed = feed !== null;
  const showAutoDownload = channelKind !== 'artists' && record !== null;
  const custom = record !== null && autoDownloadOverrideIsCustom(record.override);

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        scrollIndicatorInsets={scrollIndicatorInsets}
        style={styles.scroll}
        testID={`${testIDPrefix}-settings`}
      >
        {showFeed ? (
          <ChannelFeedSettingsGroup
            isChecking={isCheckingFeed}
            notice={feedNotice}
            onCheck={() => {
              void handleCheckFeedForUpdates();
            }}
            statusLines={feedStatusLines}
            testIDPrefix={testIDPrefix}
          />
        ) : null}

        <SettingsGroup
          spaced={showFeed}
          testID={`${testIDPrefix}-settings-notifications-card`}
          title={t('settings.notifications.notifications')}
        >
          <SettingsSwitchRow
            accessibilityLabel={t('settings.notifications.allow')}
            disabled={notifications.isSaving}
            onValueChange={(nextValue) => {
              void notifications.setEnabled(nextValue);
            }}
            testID={`${testIDPrefix}-settings-notifications`}
            title={t('settings.notifications.allow')}
            value={notifications.isEnabled}
          />
          {notifications.errorKey !== null ? (
            <View style={styles.feedInner}>
              <SettingsRowDescription testID={`${testIDPrefix}-settings-notifications-error`}>
                {t(notifications.errorKey)}
              </SettingsRowDescription>
            </View>
          ) : null}
        </SettingsGroup>
        {notifications.isEnabled ? (
          <View style={styles.sectionSpaced}>
            <Card padded={false} testID={`${testIDPrefix}-settings-notification-types`}>
              {NOTIFICATION_TYPE_ROWS.map((row) => (
                <SettingsSwitchRow
                  accessibilityHint={t('settings.dependent_of', {
                    parent: t('settings.notifications.allow'),
                  })}
                  accessibilityLabel={t(row.labelKey)}
                  key={row.type}
                  disabled={notifications.isSaving}
                  onValueChange={(nextValue) => {
                    void notifications.setTypeEnabled(row.type, nextValue);
                  }}
                  testID={`${testIDPrefix}-settings-notification-type-${row.type}`}
                  title={t(row.labelKey)}
                  value={notifications.isTypeEnabled(row.type)}
                />
              ))}
            </Card>
          </View>
        ) : null}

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
                onPress={() => {
                  if (channelIdText === null) {
                    return;
                  }
                  void planChannelDownloadAll(channelIdText).then((plan) => {
                    setDownloadAllCount(plan.downloadable.length);
                    setDownloadAllSkipped(skippedDownloadAllTotal(plan.skipped));
                    setDownloadAllVisible(true);
                  });
                }}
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
                  onPress={() => {
                    if (channelIdText === null) {
                      return;
                    }
                    void planChannelDownloadAll(channelIdText).then((plan) => {
                      setDownloadAllCount(plan.downloadable.length);
                      setDownloadAllSkipped(skippedDownloadAllTotal(plan.skipped));
                      setDownloadAllVisible(true);
                    });
                  }}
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
        <BottomChromeScrollSpacer />
      </ScrollView>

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
