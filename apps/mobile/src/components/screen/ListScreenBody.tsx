import type { ReactNode } from 'react';
import { useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';

export type ListScreenBodyProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Scrolling body under a chip row or pinned screen chrome: the page's horizontal gutter and a
 * flex fill, with no top padding. `SectionChipRow` already owns the gap below its pills, so list
 * content starts at that same seam on every chip screen instead of adding a second top inset.
 */
export function ListScreenBody({ children, style, testID }: ListScreenBodyProps) {
  const { tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          paddingHorizontal: screenBodyInsets(tokens.spacing).paddingHorizontal,
        },
      }),
    [tokens]
  );

  return (
    <View style={[styles.root, style]} testID={testID}>
      {children}
    </View>
  );
}
