import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { addByRssLastParseFailureNoticeKey } from '../../../lib/addByRss/lastParseFailure';
import { listHeaderStackGap } from '../../../theme/screenLayout';
import { typography } from '../../../theme/typography';
import type { ThemedStylesTheme } from '../../../theme/useThemedStyles';
import { useThemedStyles } from '../../../theme/useThemedStyles';

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    notice: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
      marginBottom: listHeaderStackGap(tokens.spacing),
    },
  });

type AddByRssLastParseFailureSectionProps = {
  /** Failure code from the last completed parse, or null when that parse did not fail. */
  code: string | null;
};

/**
 * Sentence above the channel header when the last completed parse of this Add by RSS feed failed.
 *
 * Credential codes use the credential notice. Every other code uses the parse-failed notice.
 * The sentence never includes the feed URL or the saved username and password.
 */
export const AddByRssLastParseFailureSection = ({ code }: AddByRssLastParseFailureSectionProps) => {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const noticeKey = addByRssLastParseFailureNoticeKey(code);
  if (noticeKey === null) {
    return null;
  }

  return (
    <Text style={styles.notice} testID="add-by-rss-last-parse-failure">
      {t(noticeKey)}
    </Text>
  );
};
