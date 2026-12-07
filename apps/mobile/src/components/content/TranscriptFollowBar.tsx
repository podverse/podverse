import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ListSearchField } from '../form/ListSearchField';
import { Button } from '../primitives/Button';

export type TranscriptFollowBarProps = {
  autoScrollOn: boolean;
  filterTestID: string;
  onChangeFilterTerm: (term: string) => void;
  onToggleAutoScroll: () => void;
  paddingHorizontal?: number;
  term: string;
  toggleTestID: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    filter: {
      flex: 1,
      minWidth: 0,
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.spacing.base,
      paddingBottom: tokens.spacing.base,
      paddingTop: tokens.spacing.base,
    },
    toggle: {
      alignSelf: 'center',
    },
  });

/**
 * FlatList sticky index for the follow bar when the list also has ListHeaderComponent.
 * Index 0 is that header; the follow bar is the first data row.
 */
export const TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX = 1;

/**
 * Sticky transcript toolbar: directory search on the left, Autoscroll On/Off on the right.
 */
export function TranscriptFollowBar({
  autoScrollOn,
  filterTestID,
  onChangeFilterTerm,
  onToggleAutoScroll,
  paddingHorizontal,
  term,
  toggleTestID,
}: TranscriptFollowBarProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const filterLabel = t('features.search.search');
  const filterPlaceholder = t('info.transcript.search_transcript');
  const toggleLabel = autoScrollOn
    ? t('misc.autoscroll.autoscroll_on')
    : t('misc.autoscroll.autoscroll_off');

  return (
    <View style={[styles.row, { paddingHorizontal: paddingHorizontal ?? 0 }]}>
      <ListSearchField
        label={filterLabel}
        onChangeTerm={onChangeFilterTerm}
        placeholder={filterPlaceholder}
        style={styles.filter}
        term={term}
        testID={filterTestID}
      />
      <View style={styles.toggle}>
        <Button
          label={toggleLabel}
          onPress={onToggleAutoScroll}
          size="sm"
          testID={toggleTestID}
          variant="outline"
        />
      </View>
    </View>
  );
}
