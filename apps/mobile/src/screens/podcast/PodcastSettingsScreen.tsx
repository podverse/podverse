import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { DTOChannel } from '@podverse/helpers';

import { requestWithMobileAuthRefresh, requestWithoutMobileAuth } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import { useFeedParseStatusLines } from '../../components/channel';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { ListRow } from '../../components/primitives/ListRow';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { autoDownloadRepository } from '../../data/repositories/autoDownloadRepository';
import { autoDownloadPressAccess } from '../../downloads/autoDownloadPressAccess';
import { syncAutoDownloadRegistrationNow } from '../../downloads/autoDownloadRegistrationSync';
import { useChannelNotifications } from '../../hooks/useChannelNotifications';
import { bindTranslate } from '../../i18n/bindTranslate';
import { NOTIFICATION_TYPE_ROWS } from '../../lib/notifications/notificationTypeRows';
import { handleRateLimitMessage } from '../../lib/rateLimit/handleRateLimitMessage';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import { useMembership } from '../../membership/useMembership';
import { readAutoDownloadCellularDefaultEnabled } from '../../prefs/downloadPrefs';
import { settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

type PodcastSettingsScreenProps = {
  route: {
    params: {
      podcastId: string;
    };
  };
};

/**
 * Settings for one podcast: feed parse status, notification switches, and auto-download.
 *
 * A lapsed member sees the same controls a current member does and meets the gate on write.
 * Unsubscribe stays on the podcast screen. No membership state blocks it.
 */
export function PodcastSettingsScreen({ route }: PodcastSettingsScreenProps) {
  const { podcastId } = route.params;
  const { t } = useTranslation();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const membership = useMembership();
  const { styles: themeStyles, tokens } = useTheme();
  const [channel, setChannel] = useState<DTOChannel | null>(null);
  const [feedNotice, setFeedNotice] = useState<string | null>(null);
  const [isCheckingFeed, setIsCheckingFeed] = useState<boolean>(false);
  const [autoDownloadEnabled, setAutoDownloadEnabled] = useState(false);
  const [allowCellular, setAllowCellular] = useState(false);
  const [autoDownloadSaving, setAutoDownloadSaving] = useState(false);

  const isSignedIn = status === 'authenticated';

  const notifications = useChannelNotifications({
    channelId: channel?.id ?? null,
    channelIdText: podcastId,
  });

  const authContext = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      try {
        const response = await requestWithoutMobileAuth(async (api) =>
          api.reqChannelGetByIdOrIdText(podcastId)
        );
        if (isMounted) {
          setChannel(response);
        }
      } catch {
        // The notification switches read from the account, so they still work without the channel.
        // The feed section reports its own absence rather than the screen failing whole.
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [podcastId]);

  useEffect(() => {
    let isMounted = true;
    void (async () => {
      const row = await autoDownloadRepository.getByChannelIdText(podcastId);
      const cellularDefault = await readAutoDownloadCellularDefaultEnabled();
      if (!isMounted) {
        return;
      }
      setAutoDownloadEnabled(row?.enabled ?? false);
      setAllowCellular(row?.allowCellular ?? cellularDefault);
    })();
    return () => {
      isMounted = false;
    };
  }, [podcastId]);

  const feed = channel?.feed ?? null;
  const feedLog = feed?.feed_log;
  const feedStatusLines = useFeedParseStatusLines(
    feedLog === undefined
      ? null
      : {
          lastFailedParseTime: feedLog.last_failed_parse_time,
          lastFinishedParseTime: feedLog.last_finished_parse_time,
        }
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

  const requireAutoDownloadAccess = useCallback((): boolean => {
    const decision = autoDownloadPressAccess({
      autoDownloadAllowed: evaluateFeature('auto_download').allowed,
      isSignedIn,
      isTierKnown,
      surface: 'podcast_toggle',
    });
    if (decision === 'login') {
      openGate('needs_account');
      return false;
    }
    if (decision === 'membership') {
      openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
      return false;
    }
    return decision === 'run';
  }, [evaluateFeature, isSignedIn, isTierKnown, membership.isExpired, openGate]);

  const handleAutoDownloadToggle = useCallback(
    async (next: boolean) => {
      if (autoDownloadSaving) {
        return;
      }
      if (!requireAutoDownloadAccess()) {
        return;
      }
      setAutoDownloadSaving(true);
      try {
        const cellularDefault = await readAutoDownloadCellularDefaultEnabled();
        await autoDownloadRepository.upsertChannel({
          allowCellular: next ? allowCellular || cellularDefault : allowCellular,
          channelIdText: podcastId,
          enabled: next,
          source: 'directory',
        });
        setAutoDownloadEnabled(next);
        if (next && !allowCellular) {
          setAllowCellular(cellularDefault);
        }
        void syncAutoDownloadRegistrationNow();
      } finally {
        setAutoDownloadSaving(false);
      }
    },
    [allowCellular, autoDownloadSaving, podcastId, requireAutoDownloadAccess]
  );

  const handleCellularToggle = useCallback(
    async (next: boolean) => {
      if (autoDownloadSaving) {
        return;
      }
      if (!requireAutoDownloadAccess()) {
        return;
      }
      setAutoDownloadSaving(true);
      try {
        await autoDownloadRepository.upsertChannel({
          allowCellular: next,
          channelIdText: podcastId,
          enabled: autoDownloadEnabled,
          source: 'directory',
        });
        setAllowCellular(next);
      } finally {
        setAutoDownloadSaving(false);
      }
    },
    [autoDownloadEnabled, autoDownloadSaving, podcastId, requireAutoDownloadAccess]
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        cardStack: {
          gap: settingsCardGap(tokens.spacing),
        },
        feedInner: {
          gap: settingsCardInnerGap(tokens.spacing),
          padding: tokens.spacing.lg,
        },
        feedStatus: {
          gap: tokens.spacing.xs,
        },
        notice: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.sm,
        },
        sectionDescription: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.xs,
        },
        feedHeading: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          fontWeight: '700',
        },
        feedStatusLine: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
        sectionHeading: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          fontWeight: '700',
          marginBottom: tokens.spacing.xs,
        },
        sectionInner: {
          padding: tokens.spacing.lg,
        },
        sectionStack: {
          marginTop: tokens.spacing.md,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <MobileScreenContainer testID="podcast-settings-screen">
      <View style={styles.cardStack}>
        <Card padded={false} testID="podcast-settings-feed-card">
          <View style={styles.feedInner}>
            <Text style={styles.feedHeading}>{t('info.rss_feed')}</Text>
            {feedStatusLines.length > 0 ? (
              <View style={styles.feedStatus}>
                {feedStatusLines.map((line) => (
                  <Text key={line} style={styles.feedStatusLine}>
                    {line}
                  </Text>
                ))}
              </View>
            ) : null}
            <Button
              fullWidth
              label={t('settings.feed.check_feed_for_updates')}
              loading={isCheckingFeed}
              onPress={() => {
                void handleCheckFeedForUpdates();
              }}
              size="form"
              testID="podcast-settings-check-feed"
              variant="secondary"
            />
            {feedNotice !== null ? (
              <Text style={styles.feedStatusLine} testID="podcast-settings-feed-notice">
                {feedNotice}
              </Text>
            ) : null}
          </View>
        </Card>

        <Card padded={false} testID="podcast-settings-notifications-card">
          <View style={styles.sectionInner}>
            <Text style={styles.sectionHeading}>{t('settings.notifications.notifications')}</Text>
            <ListRow
              testID="podcast-settings-notifications-row"
              title={t('features.notifications.enable_notifications_for_this_podcast')}
              trailing={
                <Switch
                  accessibilityLabel={t(
                    'features.notifications.enable_notifications_for_this_podcast'
                  )}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: notifications.isEnabled }}
                  disabled={notifications.isSaving}
                  onValueChange={(nextValue) => {
                    void notifications.setEnabled(nextValue);
                  }}
                  testID="podcast-settings-notifications-toggle"
                  value={notifications.isEnabled}
                />
              }
            />
            {notifications.isEnabled ? (
              <View style={styles.sectionStack} testID="podcast-settings-notification-types">
                <Text style={styles.sectionHeading}>
                  {t('settings.notifications.type_defaults_section')}
                </Text>
                {NOTIFICATION_TYPE_ROWS.map((row) => (
                  <ListRow
                    key={row.type}
                    testID={`podcast-settings-notification-type-${row.type}`}
                    title={t(row.labelKey)}
                    trailing={
                      <Switch
                        accessibilityLabel={t(row.labelKey)}
                        disabled={notifications.isSaving}
                        onValueChange={(nextValue) => {
                          void notifications.setTypeEnabled(row.type, nextValue);
                        }}
                        value={notifications.isTypeEnabled(row.type)}
                      />
                    }
                  />
                ))}
              </View>
            ) : null}
            {notifications.errorKey !== null ? (
              <Text style={styles.notice} testID="podcast-settings-notifications-error">
                {t(notifications.errorKey)}
              </Text>
            ) : null}
          </View>
        </Card>

        <Card padded={false} testID="podcast-settings-auto-download-card">
          <View style={styles.sectionInner}>
            <ListRow
              testID="podcast-settings-auto-download"
              title={t('features.download.auto_download')}
              trailing={
                <Switch
                  accessibilityLabel={t('features.download.auto_download')}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: autoDownloadEnabled, busy: autoDownloadSaving }}
                  disabled={autoDownloadSaving}
                  onValueChange={(nextValue) => {
                    void handleAutoDownloadToggle(nextValue);
                  }}
                  testID="podcast-settings-auto-download-toggle"
                  value={autoDownloadEnabled}
                />
              }
            />
            <Text style={styles.sectionDescription}>
              {t('features.download.auto_download_help')}
            </Text>
            {autoDownloadEnabled ? (
              <View style={styles.sectionStack}>
                <ListRow
                  testID="podcast-settings-auto-download-cellular"
                  title={t('features.download.auto_download_cellular')}
                  trailing={
                    <Switch
                      accessibilityLabel={t('features.download.auto_download_cellular')}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: allowCellular, busy: autoDownloadSaving }}
                      disabled={autoDownloadSaving}
                      onValueChange={(nextValue) => {
                        void handleCellularToggle(nextValue);
                      }}
                      testID="podcast-settings-auto-download-cellular-toggle"
                      value={allowCellular}
                    />
                  }
                />
                <Text style={styles.sectionDescription}>
                  {t('features.download.auto_download_cellular_help')}
                </Text>
              </View>
            ) : null}
          </View>
        </Card>
      </View>
    </MobileScreenContainer>
  );
}
