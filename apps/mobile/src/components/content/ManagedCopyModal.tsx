import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import { useTheme } from '../../theme/useTheme';
import { AppOverlay, OverlayPanel } from '../overlay';
import { HeaderBarChrome } from '../screen/HeaderBarChrome';
import { LoadingSection } from '../state/LoadingSection';
import { RetryableError } from '../state/RetryableError';
import { CopyMarkdown } from './CopyMarkdown';

type ManagedCopyModalProps = {
  backAccessibilityLabel: string;
  backTestID: string;
  errorKey: string | null;
  isLoading: boolean;
  markdown: string | null;
  onClose: () => void;
  onRetry: () => void;
  testID: string;
  title: string;
  visible: boolean;
};

/**
 * Full-screen reader for managed copy, dismissed by the down caret or a pull-down. The panel
 * stays transparent so the drag reveals the screen this reader opened over.
 */
export function ManagedCopyModal({
  backAccessibilityLabel,
  backTestID,
  errorKey,
  isLoading,
  markdown,
  onClose,
  onRetry,
  testID,
  title,
  visible,
}: ManagedCopyModalProps) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        body: {
          paddingHorizontal: tokens.spacing.lg,
          paddingTop: tokens.spacing.md,
        },
        inset: {
          flex: 1,
          paddingBottom: insets.bottom,
        },
        panel: {
          flex: 1,
        },
        scroll: {
          flex: 1,
        },
      }),
    [insets.bottom, tokens.spacing.lg, tokens.spacing.md]
  );

  const markdownBody = !isLoading && errorKey === null ? markdown : null;

  return (
    <AppOverlay animation="slide" onRequestClose={onClose} visible={visible}>
      <OverlayPanel style={styles.panel} testID={testID}>
        <SlideUpDismissGesture enabled holdOffsetOnDismiss onDismiss={onClose}>
          <View style={styles.inset}>
            <HeaderBarChrome
              backAccessibilityLabel={backAccessibilityLabel}
              backIcon="chevron-down"
              backTestID={backTestID}
              onBack={onClose}
              title={title}
            />
            <SlideUpDismissFrame>
              {(dismissScroll) => (
                <>
                  {isLoading ? <LoadingSection testID={`${testID}-loading`} /> : null}
                  {!isLoading && markdownBody === null ? (
                    <View style={styles.body}>
                      <RetryableError
                        errorKey={errorKey ?? 'errors.generic'}
                        onRetry={onRetry}
                        testID={`${testID}-error`}
                      />
                    </View>
                  ) : null}
                  {markdownBody !== null ? (
                    <GestureDetector gesture={dismissScroll.gesture}>
                      <ScrollView
                        collapsable={false}
                        contentContainerStyle={styles.body}
                        keyboardShouldPersistTaps="handled"
                        onScroll={dismissScroll.onScroll}
                        scrollEventThrottle={16}
                        style={styles.scroll}
                      >
                        <CopyMarkdown markdown={markdownBody} />
                      </ScrollView>
                    </GestureDetector>
                  ) : null}
                </>
              )}
            </SlideUpDismissFrame>
          </View>
        </SlideUpDismissGesture>
      </OverlayPanel>
    </AppOverlay>
  );
}
