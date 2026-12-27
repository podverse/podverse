import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Share, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions } from '../../components/form';
import { LIST_REMOVE_CLIPPED_SUBVIEWS, ListRow } from '../../components/primitives';
import { ListEmpty } from '../../components/state/ListEmpty';
import { LoadingSection } from '../../components/state/LoadingSection';
import { isMobileE2eFromEnv } from '../../config/env';
import { formatDebugTraceExport } from '../../debug/debugTrace';
import { debugTraceRepository } from '../../debug/debugTraceRepository';
import { debugTrace } from '../../debug/debugTraceRuntime';
import type { DebugTraceStoredLine } from '../../debug/debugTraceSession';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { formActionsTopGap } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { readErrorLogDeviceContext } from './errorLogDeviceContext.read';

const categoryKey = (category: string): string => {
  if (
    category === 'api' ||
    category === 'playback' ||
    category === 'session' ||
    category === 'sync'
  ) {
    return `debug_trace.category.${category}`;
  }
  return '';
};

/**
 * Newest-first list of the current debug trace, with share and clear.
 * Share asks first. The native sheet stays closed during E2E.
 */
export function MoreDebugTraceScreen() {
  const { i18n, t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();
  const [lines, setLines] = useState<DebugTraceStoredLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isShareConfirmVisible, setIsShareConfirmVisible] = useState(false);
  const [isClearConfirmVisible, setIsClearConfirmVisible] = useState(false);

  const load = useCallback(async () => {
    try {
      setLines(await debugTraceRepository.listNewestFirst());
    } catch {
      setLines([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const refresh = async () => {
        try {
          const next = await debugTraceRepository.listNewestFirst();
          if (!cancelled) {
            setLines(next);
          }
        } catch {
          if (!cancelled) {
            setLines([]);
          }
        } finally {
          if (!cancelled) {
            setIsLoading(false);
          }
        }
      };
      void refresh();
      const id = setInterval(() => {
        void refresh();
      }, 1000);
      return () => {
        cancelled = true;
        clearInterval(id);
      };
    }, [])
  );

  const styles = StyleSheet.create({
    actions: {
      marginBottom: formActionsTopGap(tokens.spacing),
    },
    content: {
      padding: tokens.spacing.lg,
      paddingBottom: tokens.spacing['2xl'],
    },
    rowDivider: {
      borderTopColor: themeStyles.border.borderColor,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    screen: {
      backgroundColor: themeStyles.screen.backgroundColor,
      flex: 1,
    },
  });

  const shareNow = useCallback(() => {
    if (isMobileE2eFromEnv()) {
      return;
    }
    const message = formatDebugTraceExport(lines, readErrorLogDeviceContext(i18n.language));
    void Share.share({ message }).catch(() => undefined);
  }, [i18n.language, lines]);

  const renderHeader = () => (
    <FormActions
      actions={[
        {
          disabled: lines.length === 0,
          label: t('debug_trace.share'),
          onPress: () => {
            setIsShareConfirmVisible(true);
          },
          testID: 'debug-trace-share',
        },
        {
          disabled: lines.length === 0,
          label: t('debug_trace.clear'),
          onPress: () => {
            setIsClearConfirmVisible(true);
          },
          testID: 'debug-trace-clear',
          variant: 'secondary',
        },
      ]}
      style={styles.actions}
    />
  );

  return (
    <View style={styles.screen} testID="debug-trace-screen">
      <FlatList
        contentContainerStyle={styles.content}
        data={lines}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          isLoading ? (
            <LoadingSection testID="debug-trace-loading" />
          ) : (
            <ListEmpty messageKey="debug_trace.empty" testID="debug-trace-empty" />
          )
        }
        ListFooterComponent={<BottomChromeScrollSpacer />}
        ListHeaderComponent={renderHeader()}
        removeClippedSubviews={LIST_REMOVE_CLIPPED_SUBVIEWS}
        renderItem={({ index, item }) => {
          const key = categoryKey(item.category);
          const title = key.length > 0 ? t(key) : item.category;
          const sessionStarted = item.category === 'session' && item.message === 'started';
          return (
            <View style={index > 0 ? styles.rowDivider : undefined}>
              <ListRow
                accessibilityLabel={`${title}. ${item.message}`}
                meta={item.occurredAt}
                subtitle={item.message}
                subtitleNumberOfLines={4}
                subtitleTestID={sessionStarted ? 'debug-trace-session-started' : undefined}
                testID={sessionStarted ? 'debug-trace-row' : `debug-trace-row-${item.id}`}
                title={title}
              />
            </View>
          );
        }}
        scrollIndicatorInsets={scrollIndicatorInsets}
      />
      <ConfirmDialog
        body={t('debug_trace.share_warning_body')}
        cancelLabel={t('debug_trace.cancel')}
        cancelTestID="debug-trace-share-cancel"
        confirmLabel={t('debug_trace.share_confirm')}
        confirmTestID="debug-trace-share-confirm"
        onCancel={() => {
          setIsShareConfirmVisible(false);
        }}
        onConfirm={() => {
          setIsShareConfirmVisible(false);
          shareNow();
        }}
        testID="debug-trace-share-dialog"
        title={t('debug_trace.share_warning_title')}
        visible={isShareConfirmVisible}
      />
      <ConfirmDialog
        body={t('debug_trace.clear_confirm_body')}
        cancelLabel={t('debug_trace.cancel')}
        cancelTestID="debug-trace-clear-cancel"
        confirmLabel={t('debug_trace.clear')}
        confirmTestID="debug-trace-clear-confirm"
        onCancel={() => {
          setIsClearConfirmVisible(false);
        }}
        onConfirm={() => {
          setIsClearConfirmVisible(false);
          void debugTrace.clearLines().then(() => load());
        }}
        testID="debug-trace-clear-dialog"
        title={t('debug_trace.clear_confirm_title')}
        visible={isClearConfirmVisible}
      />
    </View>
  );
}
