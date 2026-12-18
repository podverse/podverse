import type { ReactElement, ReactNode } from 'react';
import { useMemo } from 'react';
import { type RefreshControlProps, StyleSheet, Text, View } from 'react-native';

import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { KeyboardAwareView } from './KeyboardAwareView';

type MobileScreenContainerProps = {
  children: ReactNode;
  /** Omit on pushed stack screens — the native nav title is the heading (iOS Settings style). */
  heading?: string;
  /** Pull to refresh. A short screen still bounces so the pull can start. */
  refreshControl?: ReactElement<RefreshControlProps>;
  scrollEnabled?: boolean;
  testID: string;
};

export function MobileScreenContainer({
  children,
  heading,
  refreshControl,
  scrollEnabled = true,
  testID,
}: MobileScreenContainerProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        content: {
          ...screenBodyInsets(tokens.spacing),
          flexGrow: 1,
          paddingBottom: tokens.spacing['2xl'],
        },
        heading: {
          color: themeStyles.textPrimary.color,
          fontSize: 28,
          fontWeight: '700',
          marginBottom: tokens.spacing.lg,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View
      accessible={false}
      collapsable={false}
      style={{ backgroundColor: themeStyles.screen.backgroundColor, flex: 1 }}
      testID={testID}
    >
      <KeyboardAwareView style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          alwaysBounceVertical={refreshControl !== undefined}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          scrollEnabled={scrollEnabled}
          scrollIndicatorInsets={scrollIndicatorInsets}
          style={{ flex: 1 }}
        >
          {heading !== undefined ? <Text style={styles.heading}>{heading}</Text> : null}
          {children}
          <BottomChromeScrollSpacer />
        </KeyboardAwareScrollView>
      </KeyboardAwareView>
    </View>
  );
}
