import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { TEXT_FIELD_EDGE_HIT_SLOP, TextField } from '../../components/form/TextField';
import { useTheme } from '../../theme/useTheme';

type BrowseDirectorySearchFieldProps = {
  onChangeText: (value: string) => void;
  /** Omitted when this directory cannot search the selected chip. */
  onSearchGlobal?: () => void;
  value: string;
};

/**
 * Browse body search. The glass matches Search. The globe, when present, sits at the far right
 * of the pill, after the clear control.
 */
export function BrowseDirectorySearchField({
  onChangeText,
  onSearchGlobal,
  value,
}: BrowseDirectorySearchFieldProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();
  const label = t('features.browse.search_placeholder');

  return (
    <TextField
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      clearAccessibilityLabel={t('misc.clear_search')}
      clearTestID="browse-search-clear"
      leading={<Ionicons color={themeStyles.textSecondary.color} name="search" size={18} />}
      onChangeText={onChangeText}
      placeholder={label}
      returnKeyType="search"
      testID="browse-search-input"
      trailing={
        onSearchGlobal !== undefined ? (
          <Pressable
            accessibilityLabel={t('features.browse.search_global')}
            accessibilityRole="button"
            hitSlop={TEXT_FIELD_EDGE_HIT_SLOP}
            onPress={onSearchGlobal}
            style={styles.globe}
            testID="browse-search-global"
          >
            <Ionicons color={themeStyles.textSecondary.color} name="globe-outline" size={18} />
          </Pressable>
        ) : undefined
      }
      value={value}
    />
  );
}

const styles = StyleSheet.create({
  globe: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    width: '100%',
  },
});
