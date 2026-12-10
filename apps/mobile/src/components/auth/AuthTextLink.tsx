import type { AccessibilityState } from 'react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

type AuthTextLinkProps = {
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  label: string;
  onPress: () => void;
  testID: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    link: {
      color: tokens.text.link,
      fontWeight: '600',
    },
  });

/**
 * A field-adjacent auth link (forgot password, resend verification, second-factor email).
 * Smaller than {@link AuthAccountSwitch}. It stays in the field column.
 */
export function AuthTextLink({
  accessibilityLabel,
  accessibilityState,
  label,
  onPress,
  testID,
}: AuthTextLinkProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="link"
      accessibilityState={accessibilityState}
      onPress={onPress}
      testID={testID}
    >
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}
