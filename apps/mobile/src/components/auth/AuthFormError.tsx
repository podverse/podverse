import { StyleSheet, Text } from 'react-native';

import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

type AuthFormErrorProps = {
  message: string;
  testID: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    error: {
      color: tokens.text.danger,
      fontWeight: '700',
      marginTop: tokens.spacing.md,
    },
  });

/** Form-level failure under the submit button. Field-level errors stay with their field. */
export function AuthFormError({ message, testID }: AuthFormErrorProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Text accessibilityLiveRegion="polite" style={styles.error} testID={testID}>
      {message}
    </Text>
  );
}
