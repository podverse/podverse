import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { BROWSE_DIRECTORY_SEARCH_MAX_LENGTH } from '@podverse/helpers/browseDirectorySearch';

import { TextField } from '../../components/form/TextField';
import { useTheme } from '../../theme/useTheme';

type BrowseDirectorySearchFieldProps = {
  /** Already localized. Accessible name only. */
  label: string;
  onChangeText: (value: string) => void;
  /** Already localized. The chip's hint, distinct from `label`. */
  placeholder: string;
  value: string;
};

/**
 * Directory search for the chip on screen. A search icon in the placeholder color leads the pill.
 */
export function BrowseDirectorySearchField({
  label,
  onChangeText,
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
      clearAccessibilityLabel={t('misc.clear_search')}
      clearTestID="browse-search-clear"
      leading={<Ionicons color={themeStyles.textPlaceholder.color} name="search" size={18} />}
      maxLength={BROWSE_DIRECTORY_SEARCH_MAX_LENGTH}
      onChangeText={onChangeText}
      placeholder={placeholder}
      returnKeyType="done"
      testID="browse-search-input"
      value={value}
    />
  );
}
