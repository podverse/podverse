import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Share, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions, SettingsRowDescription, SettingsSwitchRow } from '../../components/form';
import { Badge, LIST_REMOVE_CLIPPED_SUBVIEWS, ListRow } from '../../components/primitives';
import { ListEmpty } from '../../components/state/ListEmpty';
import { LoadingSection } from '../../components/state/LoadingSection';
import { getMobileConfig } from '../../config';
import { isMobileE2eFromEnv } from '../../config/env';
import type { SyncEventLogEntry } from '../../data/repositories';
import { formatSyncEventLogExport, syncEventLogRepository } from '../../data/repositories';
import { formatDebugTraceRemaining } from '../../debug/debugTrace';
import { useDebugTraceRecording } from '../../debug/useDebugTraceRecording';
import { bindTranslate } from '../../i18n/bindTranslate';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { formActionsTopGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import { readErrorLogDeviceContext } from './errorLogDeviceContext.read';
import {
  ERROR_LOG_OUTCOME_BADGE_TONES,
  ERROR_LOG_OUTCOME_LABEL_KEYS,
  errorLogCategoryLabel,
  errorLogSubject,
  useErrorLogTimestampFormatter,
} from './errorLogPresentation';
import { ErrorLogShareWarningDialog, useErrorLogShareWarning } from './ErrorLogShareWarning';

/**
 * Abridged error log: one tappable row per entry (outcome, category, time, code, and what it was
 * about). The detail screen holds everything else, plus copy and email. Sharing the log asks
 * for confirmation before the report leaves the device.
 */
export function MoreErrorLogScreen() {
  const { i18n, t } = useTranslation();
  const supportEmail = getMobileConfig().contactEmail;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();
  const timestampFormatter = useErrorLogTimestampFormatter();
  const [entries, setEntries] = useState<SyncEventLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isClearConfirmVisible, setIsClearConfirmVisible] = useState<boolean>(false);
  const [traceAnnouncement, setTraceAnnouncement] = useState('');
  const trace = useDebugTraceRecording();
  const shareWarning = useErrorLogShareWarning();

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      setEntries(await syncEventLogRepository.list());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const performExport = useCallback(() => {
    // The native share sheet is modal and stops Maestro dead, so E2E exercises the button without it.
    if (isMobileE2eFromEnv()) {
      return;
    }
    const message = formatSyncEventLogExport(entries, readErrorLogDeviceContext(i18n.language));
    void Share.share({ message }).catch(() => {
      // Dismissing the share sheet is not a failure worth reporting on a diagnostics screen.
    });
  }, [entries, i18n.language]);

  const handleClear = useCallback(() => {
    setIsClearConfirmVisible(false);
    void syncEventLogRepository.clear().then(load);
  }, [load]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        actions: {
          marginBottom: formActionsTopGap(tokens.spacing),
          marginTop: formActionsTopGap(tokens.spacing),
        },
        chevron: {
          color: themeStyles.textSecondary.color,
          fontSize: 18,
        },
        content: {
          padding: tokens.spacing.lg,
          paddingBottom: tokens.spacing['2xl'],
        },
        intro: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
        },
        outcomeBadge: {
          alignSelf: 'center',
        },
        rowDivider: {
          borderTopColor: themeStyles.border.borderColor,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        screen: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
        traceBlock: {
          marginBottom: tokens.spacing.lg,
        },
        traceLive: {
          height: 1,
          opacity: 0,
          width: 1,
        },
        traceRemaining: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  const renderRow = ({ item, index }: { index: number; item: SyncEventLogEntry }) => {
    const category = errorLogCategoryLabel(bindTranslate(t), item.jobKind);
    const outcomeLabel = t(ERROR_LOG_OUTCOME_LABEL_KEYS[item.outcome]);
    const timestamp = timestampFormatter.format(new Date(item.occurredAt));
    const subtitle = item.errorCode === null ? timestamp : `${timestamp} · ${item.errorCode}`;
    const subject = errorLogSubject(item) ?? undefined;

    // One announcement per entry, so a screen reader user can tell which code belongs to which row.
    const accessibilityLabel = [category, outcomeLabel, timestamp, item.errorCode, subject]
      .filter((part) => part !== null && part !== undefined && part !== '')
      .join('. ');

    return (
      <View style={index > 0 ? styles.rowDivider : undefined}>
        <ListRow
          accessibilityLabel={`${accessibilityLabel}. ${t('error_log.row_a11y_hint')}`}
          leading={
            <Badge
              label={outcomeLabel}
              style={styles.outcomeBadge}
              testID={`error-log-row-outcome-${item.id}`}
              tone={ERROR_LOG_OUTCOME_BADGE_TONES[item.outcome]}
            />
          }
          meta={subject}
          onPress={() => {
            navigation.navigate(MORE_STACK_ROUTES.MoreErrorLogDetail, { entryId: item.id });
          }}
          subtitle={subtitle}
          subtitleNumberOfLines={1}
          subtitleTestID={`error-log-row-code-${item.id}`}
          testID={`error-log-row-${item.id}`}
          title={category}
          trailing={<Text style={styles.chevron}>›</Text>}
        />
      </View>
    );
  };

  const renderHeader = () => (
    <View>
      <View style={styles.traceBlock}>
        <SettingsSwitchRow
          accessibilityHint={t('debug_trace.description')}
          accessibilityLabel={t('debug_trace.title')}
          inset={false}
          onValueChange={(next) => {
            setTraceAnnouncement(
              next ? t('debug_trace.recording_started') : t('debug_trace.recording_stopped')
            );
            if (next) {
              void trace.start();
            } else {
              void trace.stop();
            }
          }}
          switchTestID="debug-trace-toggle"
          testID="debug-trace-switch"
          title={t('debug_trace.title')}
          value={trace.recording}
        >
          <SettingsRowDescription testID="debug-trace-description">
            {t('debug_trace.description')}
          </SettingsRowDescription>
          {trace.recording && trace.expiresAt !== null ? (
            <Text style={styles.traceRemaining} testID="debug-trace-remaining">
              {t('debug_trace.recording', {
                time: formatDebugTraceRemaining(trace.expiresAt, trace.now),
              })}
            </Text>
          ) : null}
        </SettingsSwitchRow>
        <Text accessibilityLiveRegion="polite" style={styles.traceLive}>
          {traceAnnouncement}
        </Text>
        <ListRow
          onPress={() => {
            navigation.navigate(MORE_STACK_ROUTES.MoreDebugTrace);
          }}
          subtitle={t('debug_trace.open_subtitle')}
          testID="debug-trace-open"
          title={t('debug_trace.open')}
        />
      </View>
      <Text style={styles.intro}>{t('error_log.intro', { email: supportEmail })}</Text>
      <FormActions
        actions={[
          {
            disabled: entries.length === 0,
            label: t('error_log.export'),
            onPress: () => {
              shareWarning.request('share', performExport);
            },
            testID: 'error-log-export',
          },
          {
            disabled: entries.length === 0,
            label: t('error_log.clear'),
            onPress: () => {
              setIsClearConfirmVisible(true);
            },
            testID: 'error-log-clear',
            variant: 'secondary',
          },
        ]}
        style={styles.actions}
      />
    </View>
  );

  return (
    <View style={styles.screen} testID="error-log-screen">
      <FlatList
        contentContainerStyle={styles.content}
        data={entries}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          isLoading ? (
            <LoadingSection testID="error-log-loading" />
          ) : (
            <ListEmpty messageKey="error_log.empty" testID="error-log-empty" />
          )
        }
        ListFooterComponent={<BottomChromeScrollSpacer />}
        ListHeaderComponent={renderHeader()}
        scrollIndicatorInsets={scrollIndicatorInsets}
        removeClippedSubviews={LIST_REMOVE_CLIPPED_SUBVIEWS}
        renderItem={renderRow}
      />
      <ConfirmDialog
        body={t('error_log.clear_confirm_body')}
        cancelLabel={t('misc.cancel')}
        cancelTestID="error-log-clear-cancel"
        confirmLabel={t('error_log.clear')}
        confirmTestID="error-log-clear-confirm"
        onCancel={() => {
          setIsClearConfirmVisible(false);
        }}
        onConfirm={handleClear}
        testID="error-log-clear-confirm-dialog"
        title={t('error_log.clear_confirm_title')}
        visible={isClearConfirmVisible}
      />
      <ErrorLogShareWarningDialog
        action={shareWarning.action}
        hideChecked={shareWarning.hideChecked}
        onCancel={shareWarning.onCancel}
        onConfirm={shareWarning.onConfirm}
        onHideCheckedChange={shareWarning.onHideCheckedChange}
        visible={shareWarning.visible}
      />
    </View>
  );
}
