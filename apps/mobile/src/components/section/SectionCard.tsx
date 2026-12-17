import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme/useTheme';
import { SectionHeading } from './SectionHeading';

type SectionCardProps = {
  children: ReactNode;
  heading?: string;
  style?: ViewStyle;
  testID?: string;
};

export function SectionCard({ children, heading, style, testID }: SectionCardProps) {
  const { styles: themeStyles, tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: tokens.background.secondary,
          borderColor: themeStyles.border.borderColor,
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          marginTop: tokens.spacing.md,
          padding: tokens.spacing.lg,
        },
        heading: {
          marginBottom: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View style={[styles.card, style]} testID={testID}>
      {heading !== undefined && heading.length > 0 ? (
        <SectionHeading style={styles.heading}>{heading}</SectionHeading>
      ) : null}
      {children}
    </View>
  );
}
