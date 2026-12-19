import { Ionicons } from '@expo/vector-icons';
import type { ForwardRefExoticComponent, RefAttributes } from 'react';
import { forwardRef, useMemo } from 'react';
import type { ViewInstance } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/useTheme';

const HANDLE_SIZE = 44;

export type ReorderHandleProps = {
  testID?: string;
};

/**
 * Visual drag grip. The parent owns the pan gesture and accessibility; this view is decorative.
 * The root stays in the native tree so a GestureDetector can attach to it.
 */
export const ReorderHandle: ForwardRefExoticComponent<
  ReorderHandleProps & RefAttributes<ViewInstance>
> = forwardRef<ViewInstance, ReorderHandleProps>(function ReorderHandle({ testID }, ref) {
  const { styles: themeStyles, tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        handle: {
          alignItems: 'center',
          height: HANDLE_SIZE,
          justifyContent: 'center',
          width: HANDLE_SIZE,
        },
      }),
    []
  );

  return (
    <View
      accessible={false}
      collapsable={false}
      importantForAccessibility="no"
      ref={ref}
      style={styles.handle}
      testID={testID}
    >
      <Ionicons
        color={themeStyles.textSecondary.color}
        name="reorder-three"
        size={tokens.spacing.xl}
      />
    </View>
  );
});
