import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

import { useTheme } from '../../theme/useTheme';

/** Glyph size for the last-parse failure mark. Wide enough to read beside the unseen dot. */
export const PARSE_FAILURE_ICON_SIZE = 22;

export type ParseFailureIconProps = {
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Danger circle for a feed whose last completed Add by RSS parse failed.
 *
 * Decorative on its own. The parent row or tile folds the failure into its accessibility label.
 */
export const ParseFailureIcon = memo(function ParseFailureIcon({
  style,
  testID,
}: ParseFailureIconProps) {
  const { tokens } = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={style}
      testID={testID}
    >
      <Ionicons color={tokens.text.danger} name="alert-circle" size={PARSE_FAILURE_ICON_SIZE} />
    </View>
  );
});
