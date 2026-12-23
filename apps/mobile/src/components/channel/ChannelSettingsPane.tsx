import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { DTOChannel } from '@podverse/helpers';

import { requestWithMobileAuthRefresh } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import type { AutoDownloadChannelKind } from '../../downloads/autoDownloadSettings';
import type { ChannelNotificationsState } from '../../hooks/useChannelNotifications';
import { bindTranslate } from '../../i18n/bindTranslate';
import { NOTIFICATION_TYPE_ROWS } from '../../lib/notifications/notificationTypeRows';
import { handleRateLimitMessage } from '../../lib/rateLimit/handleRateLimitMessage';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { screenBodyInsets, settingsCardInnerGap } from '../../theme/screenLayout';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ChannelDownloadFormatSettings } from '../download/ChannelDownloadFormatSettings';
import {
  SettingsDependentGroup,
  SettingsGroup,
  SettingsRowDescription,
  SettingsSwitchRow,
} from '../form';
import { ChannelDownloadSettingsSection } from './ChannelDownloadSettingsSection';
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

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    feedInner: {
      gap: settingsCardInnerGap(tokens.spacing),
      padding: tokens.spacing.lg,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      ...screenBodyInsets(tokens.spacing),
      paddingBottom: tokens.spacing.xl,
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

  return (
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
        title={t('misc.notifications')}
      >
        <SettingsDependentGroup
          parent={
            <>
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
            </>
          }
          parentLabel={t('settings.notifications.allow')}
          testID={`${testIDPrefix}-settings-notification-types`}
        >
          {notifications.isEnabled
            ? NOTIFICATION_TYPE_ROWS.map((row) => (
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
              ))
            : null}
        </SettingsDependentGroup>
      </SettingsGroup>

      {channelKind !== 'artists' && channelIdText !== null ? (
        <ChannelDownloadFormatSettings
          channelIdText={channelIdText}
          channelNoun={channelKind === 'albums' ? 'album' : 'podcast'}
          downloadFormats={channel?.available_download_formats ?? []}
          testIDPrefix={testIDPrefix}
        />
      ) : null}
      <ChannelDownloadSettingsSection
        channelIdText={channelIdText}
        channelKind={channelKind}
        source="directory"
        testIDPrefix={testIDPrefix}
      />
      <BottomChromeScrollSpacer />
    </ScrollView>
  );
}
