import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

type LoadingStatusProps = {
  /** Already localized primary status line. */
  label: string;
  /** Optional localized secondary line, such as a countdown. */
  detail?: string | null;
  testID?: string;
};

/**
 * Inline loading status panel. The spinner is decorative; the label and optional detail form one
 * accessible progressbar.
 */
export function LoadingStatus({ label, detail, testID = 'loading-status' }: LoadingStatusProps) {
  const { styles: themeStyles, tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          alignItems: 'center',
          gap: tokens.spacing.sm,
        },
        detail: {
          ...typography.body,
          color: themeStyles.textSecondary.color,
          textAlign: 'center',
        },
        label: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
          flexShrink: 1,
        },
        row: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  const accessibleLabel =
    detail !== undefined && detail !== null && detail !== '' ? `${label} ${detail}` : label;

  return (
    <View
      accessibilityLabel={accessibleLabel}
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.container}
      testID={testID}
    >
      <View style={styles.row}>
        <ActivityIndicator
          accessibilityElementsHidden
          color={themeStyles.buttonPrimary.backgroundColor}
          importantForAccessibility="no"
          size="small"
        />
        <Text style={styles.label}>{label}</Text>
      </View>
      {detail !== undefined && detail !== null && detail !== '' ? (
        <Text style={styles.detail}>{detail}</Text>
      ) : null}
    </View>
  );
}
