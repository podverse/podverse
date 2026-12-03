import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { BROWSE_DIRECTORY_FILTER_MAX_LENGTH } from '@podverse/helpers/browseDirectoryFilter';

import { TEXT_FIELD_EDGE_HIT_SLOP, TextField } from '../../components/form/TextField';
import { useTheme } from '../../theme/useTheme';

type BrowseDirectorySearchFieldProps = {
  /** Already localized. Accessible name only. */
  label: string;
  onChangeText: (value: string) => void;
  /** Omitted when this chip cannot open Search. */
  onSearchGlobal?: () => void;
  /** Already localized. The chip's hint, distinct from `label`. */
  placeholder: string;
  value: string;
};

/**
 * Directory filter for the chip on screen. A funnel in the placeholder color leads the pill. When
 * this chip can open Search, the globe sits after the clear control.
 */
export function BrowseDirectorySearchField({
  label,
  onChangeText,
  onSearchGlobal,
  placeholder,
  value,
}: BrowseDirectorySearchFieldProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();

  return (
    <TextField
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      clearAccessibilityLabel={t('misc.clear_filter')}
      clearTestID="browse-search-clear"
      leading={
        <Ionicons color={themeStyles.textPlaceholder.color} name="funnel-outline" size={18} />
      }
      maxLength={BROWSE_DIRECTORY_FILTER_MAX_LENGTH}
      onChangeText={onChangeText}
      placeholder={placeholder}
      returnKeyType="done"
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
