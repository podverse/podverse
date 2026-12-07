import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CopyMarkdown } from '../../components/content/CopyMarkdown';
import { AppOverlay, OverlayScrim } from '../../components/overlay';
import { HeaderBarAction } from '../../components/screen/HeaderBarAction';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { stopPropagation } from '../../lib/gesture/stopPropagation';
import { useTheme } from '../../theme/useTheme';

type MakeClipHowToCardProps = {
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

const CARD_HEADER_ALLOWANCE = 64;

/**
 * How To copy in a centered card over the clip maker. The card scrolls when the copy is taller
 * than the window.
 */
export function MakeClipHowToCard({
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
}: MakeClipHowToCardProps) {
  const { height } = useWindowDimensions();
  const { styles: themeStyles, tokens } = useTheme();
  const scrollMaxHeight = Math.max(160, Math.round(height * 0.7) - CARD_HEADER_ALLOWANCE);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        backdrop: {
          alignItems: 'center',
          flex: 1,
          justifyContent: 'center',
          padding: tokens.spacing.xl,
        },
        contents: {
          flex: 1,
        },
        body: {
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        card: {
          backgroundColor: themeStyles.screen.backgroundColor,
          borderColor: themeStyles.border.borderColor,
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          maxWidth: 420,
          width: '100%',
        },
        header: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.md,
          justifyContent: 'space-between',
          paddingHorizontal: tokens.spacing.lg,
          paddingVertical: tokens.spacing.md,
        },
        scroll: {
          maxHeight: scrollMaxHeight,
        },
        title: {
          color: themeStyles.textPrimary.color,
          flex: 1,
          fontSize: 18,
          fontWeight: '700',
        },
      }),
    [scrollMaxHeight, themeStyles, tokens]
  );

  const showCopy = !isLoading && errorKey === null && markdown !== null;

  return (
    <AppOverlay animation="fade" onRequestClose={onClose} visible={visible}>
      <OverlayScrim style={styles.contents}>
        <Pressable accessible={false} style={styles.backdrop}>
          <Pressable
            accessibilityViewIsModal
            onPress={stopPropagation}
            style={styles.card}
            testID={testID}
          >
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
              <HeaderBarAction
                accessibilityLabel={backAccessibilityLabel}
                icon="close"
                onPress={onClose}
                testID={backTestID}
              />
            </View>
            {isLoading ? <LoadingSection testID={`${testID}-loading`} /> : null}
            {!isLoading && (errorKey !== null || markdown === null) ? (
              <View style={styles.body}>
                <RetryableError
                  errorKey={errorKey ?? 'errors.generic'}
                  onRetry={onRetry}
                  testID={`${testID}-error`}
                />
              </View>
            ) : null}
            {showCopy ? (
              <ScrollView
                contentContainerStyle={styles.body}
                keyboardShouldPersistTaps="handled"
                style={styles.scroll}
              >
                <CopyMarkdown markdown={markdown} />
              </ScrollView>
            ) : null}
          </Pressable>
        </Pressable>
      </OverlayScrim>
    </AppOverlay>
  );
}
