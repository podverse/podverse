import { useTranslation } from 'react-i18next';

import { navigateToSearchScreen } from '../../navigation';
import { HeaderBarAction } from './HeaderBarAction';

type HeaderSearchButtonProps = {
  testID?: string;
};

/**
 * Title-bar search. The press raises Search from the bottom over the tabs. A down caret on
 * Search dismisses it. A saved query and its rows are restored on the next open.
 */
export function HeaderSearchButton({ testID = 'home-search' }: HeaderSearchButtonProps) {
  const { t } = useTranslation();

  return (
    <HeaderBarAction
      accessibilityLabel={t('features.search.search')}
      icon="search"
      onPress={() => {
        navigateToSearchScreen();
      }}
      testID={testID}
    />
  );
}
