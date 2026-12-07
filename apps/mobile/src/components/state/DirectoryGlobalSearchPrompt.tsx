import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';

import { navigateToSearchScreen } from '../../navigation';
import { ListEmpty } from './ListEmpty';

type DirectoryGlobalSearchPromptProps = {
  medium: QueryParamsPodcastIndexSearchMedium;
  query: string;
  variant: 'empty' | 'lastPage';
};

/**
 * Offers global search after a directory search that can hand off. Empty results replace the
 * list's empty copy. The last page sits under the rows.
 */
export function DirectoryGlobalSearchPrompt({
  medium,
  query,
  variant,
}: DirectoryGlobalSearchPromptProps) {
  return (
    <ListEmpty
      actionLabelKey="features.browse.search_global"
      actionTestID="browse-directory-search-global"
      messageKey={
        variant === 'empty'
          ? 'features.browse.directory_no_results'
          : 'features.browse.directory_last_page'
      }
      onAction={() => {
        navigateToSearchScreen({ medium, query });
      }}
      testID={
        variant === 'empty' ? 'browse-directory-search-empty' : 'browse-directory-search-last-page'
      }
    />
  );
}
