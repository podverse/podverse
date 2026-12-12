import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/useTheme';

export type CaretDisclosureProps = {
  children: ReactNode;
  /** The existing heading. This control does not set its type, size, or color. */
  header: ReactNode;
  onToggle: (open: boolean) => void;
  open: boolean;
  testID: string;
};

/** A disclosure whose only chrome is a caret before the caller's heading. */
export function CaretDisclosure({
  children,
  header,
  onToggle,
  open,
  testID,
}: CaretDisclosureProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        header: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.sm,
        },
        label: {
          flex: 1,
          minWidth: 0,
        },
        caretClosed: {
          transform: [{ rotate: '0deg' }],
        },
        caretOpen: {
          transform: [{ rotate: '90deg' }],
        },
      }),
    [tokens.spacing.sm]
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          onToggle(!open);
        }}
        style={styles.header}
        testID={testID}
      >
        <Ionicons
          accessibilityElementsHidden
          color={themeStyles.textPrimary.color}
          importantForAccessibility="no"
          name="chevron-forward"
          size={16}
          style={open ? styles.caretOpen : styles.caretClosed}
        />
        <View style={styles.label}>{header}</View>
      </Pressable>
      {open ? <View>{children}</View> : null}
    </>
  );
}
