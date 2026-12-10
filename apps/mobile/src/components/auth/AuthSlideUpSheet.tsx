import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { HeaderBarChrome } from '../screen/HeaderBarChrome';
import { MobileScreenContainer } from '../screen/MobileScreenContainer';

type AuthSlideUpSheetProps = {
  children: ReactNode;
  /**
   * Wraps `children` in `MobileScreenContainer`. Leave unset when the frame body is a fill
   * spinner that must sit on the card, as the sign-up Add by RSS limit check does.
   */
  containerTestID?: string;
  onDismiss: () => void;
  /** Downward drag from the header band. Skips the Modal slide so the drag is the only motion. */
  onDragDismiss: () => void;
  screenTestID: string;
  title: string;
};

const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) =>
  StyleSheet.create({
    root: {
      backgroundColor: themeStyles.screen.backgroundColor,
      flex: 1,
    },
  });

/**
 * Login, sign-up, and the sign-up Add by RSS limit card. Down-chevron dismiss and the drag
 * strip stay here so those sheets cannot grow a second header.
 */
export function AuthSlideUpSheet({
  children,
  containerTestID,
  onDismiss,
  onDragDismiss,
  screenTestID,
  title,
}: AuthSlideUpSheetProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const body =
    containerTestID !== undefined ? (
      <MobileScreenContainer testID={containerTestID}>{children}</MobileScreenContainer>
    ) : (
      children
    );

  return (
    <SlideUpDismissGesture enabled onDismiss={onDragDismiss}>
      <View style={styles.root} testID={screenTestID}>
        <HeaderBarChrome
          backAccessibilityLabel={t('misc.dismiss')}
          backIcon="chevron-down"
          backTestID="auth-dismiss"
          onBack={onDismiss}
          title={title}
        />
        <SlideUpDismissFrame>{() => body}</SlideUpDismissFrame>
      </View>
    </SlideUpDismissGesture>
  );
}
