import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { listSearchContentGap } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { TextField } from './TextField';

export type ListSearchHeaderProps = {
  children: ReactNode;
  /**
   * Extra space under the field when a row, tile, empty banner, spinner, or error follows. List
   * mode uses this padding for that seam; grid mode often uses `listSearchFieldBottomMargin`
   * instead and leaves this false so the two do not stack. The first list row draws its own top
   * hairline; this header does not.
   */
  hasItemsBelow: boolean;
  /**
   * Put **`listSearchFieldBottomMargin`** here (not on the field). The header's `paddingBottom`
   * is the gap from the field down to the content below. Spacing from chips / header above stays
   * the caller's `marginTop`.
   */
  style?: StyleProp<ViewStyle>;
};

/**
 * Wraps a `ListSearchField` so `listSearchContentGap` of space sits under the input when content
 * follows — a row, tile, empty banner, spinner, or error. The line, when there is one, is that
 * first row's top border — not a rule on this header. On a grid that already spaces via
 * `listSearchFieldBottomMargin`, leave `hasItemsBelow` false so the gaps do not stack.
 */
export function ListSearchHeader({ children, hasItemsBelow, style }: ListSearchHeaderProps) {
  const { tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        gap: {
          paddingBottom: listSearchContentGap(tokens.spacing),
        },
      }),
    [tokens]
  );

  return <View style={[hasItemsBelow ? styles.gap : null, style]}>{children}</View>;
}

export type ListSearchFieldProps = {
  /** Already-localized. Doubles as the accessible name, so a placeholder is not the label. */
  label: string;
  onChangeTerm: (term: string) => void;
  /** Already-localized. Defaults to `label`. */
  placeholder?: string;
  /**
   * Spacing from chips / header above is the caller's business (`marginTop`). Spacing to the first
   * list or grid content below belongs on **`ListSearchHeader`** via **`listSearchFieldBottomMargin`**
   * so the first row's top hairline is not stuck to the field.
   */
  style?: StyleProp<ViewStyle>;
  /** Input is `${testID}-input`, clear control is `${testID}-clear`. */
  testID: string;
  term: string;
};

/**
 * Directory search over a list already on screen. Compact pill matching `SearchField`, with a
 * leading search icon in the placeholder color and no debounce, so it stays responsive above the
 * list it narrows. The X is inside the pill and mounted only while `term.length > 0`. Its
 * accessible name is the shared Clear Search string. Pressing it clears the term and leaves the
 * field focused. There is no visible word.
 */
export function ListSearchField({
  label,
  onChangeTerm,
  placeholder,
  style,
  term,
  testID,
}: ListSearchFieldProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();

  return (
    <TextField
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      clearAccessibilityLabel={t('misc.clear_search')}
      clearTestID={`${testID}-clear`}
      leading={<Ionicons color={themeStyles.textPlaceholder.color} name="search" size={18} />}
      onChangeText={onChangeTerm}
      placeholder={placeholder ?? label}
      style={style}
      testID={`${testID}-input`}
      value={term}
    />
  );
}
