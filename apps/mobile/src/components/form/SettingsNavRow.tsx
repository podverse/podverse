import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../theme/useTheme';
import { ListRow } from '../primitives/ListRow';

export type SettingsNavRowProps = {
  title: string;
  subtitle?: string;
  onPress: () => void;
  testID: string;
  /**
   * Horizontal inset. Turn off when the parent already applies the page gutter, so the title
   * lines up with sibling text.
   */
  inset?: boolean;
};

/**
 * Settings row that pushes another screen. Title, optional current value, and a trailing chevron.
 */
export function SettingsNavRow({
  inset = true,
  onPress,
  subtitle,
  testID,
  title,
}: SettingsNavRowProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        chevron: {
          color: themeStyles.textSecondary.color,
          fontSize: 18,
        },
        row: {
          paddingHorizontal: tokens.spacing.lg,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View style={inset ? styles.row : undefined}>
      <ListRow
        onPress={onPress}
        paddingVertical={tokens.spacing.lg}
        subtitle={subtitle}
        testID={testID}
        title={title}
        trailing={<Text style={styles.chevron}>›</Text>}
      />
    </View>
  );
}
