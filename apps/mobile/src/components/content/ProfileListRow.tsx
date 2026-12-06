import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DTOAccount } from '@podverse/helpers';

import { bindTranslate } from '../../i18n/bindTranslate';
import { profileBio, profileDisplayName } from '../../lib/rows/catalogRowCopy';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ListRow } from '../primitives/ListRow';

export type ProfileListRowProps = {
  account: DTOAccount;
  onPress?: () => void;
  testID?: string;
};

const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) => ({
  row: {
    borderTopColor: themeStyles.border.borderColor,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

/**
 * Text-only profile catalog row. Matches web `ListProfileRow`: display name and an optional bio.
 * Account profiles have no avatar.
 */
export const ProfileListRow = memo(function ProfileListRow({
  account,
  onPress,
  testID,
}: ProfileListRowProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const bio = profileBio(account);

  return (
    <View style={styles.row}>
      <ListRow
        onPress={onPress}
        subtitle={bio ?? undefined}
        subtitleNumberOfLines={2}
        subtitleTestID={bio !== null && testID !== undefined ? `${testID}-bio` : undefined}
        testID={testID}
        title={profileDisplayName(account, bindTranslate(t))}
      />
    </View>
  );
});
