import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

type AuthFieldStackProps = {
  children: ReactNode;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    fields: {
      gap: tokens.spacing.md,
    },
  });

/** Credential fields on an auth form. One gap, including a form that has a single field. */
export function AuthFieldStack({ children }: AuthFieldStackProps) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.fields}>{children}</View>;
}
