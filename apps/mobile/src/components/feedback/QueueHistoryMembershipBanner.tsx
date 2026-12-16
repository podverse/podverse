import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

export type QueueHistoryMembershipBannerProps = {
  testID: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    message: {
      ...typography.body,
      backgroundColor: tokens.background.warning,
      borderColor: tokens.border.warning,
      borderRadius: tokens.radii.md,
      borderWidth: 1,
      color: tokens.text.warning,
      padding: tokens.spacing.md,
    },
  });

/**
 * Warning at the top of queue and history when the account can play and remove stored rows
 * and cannot add, reorder, or mark played. The sentence is `features.queue.membership_banner`.
 */
export function QueueHistoryMembershipBanner({ testID }: QueueHistoryMembershipBannerProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const message = t('features.queue.membership_banner');

  return (
    <Text accessibilityRole="text" style={styles.message} testID={testID}>
      {message}
    </Text>
  );
}
