import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SharableStatusEnum } from '@podverse/helpers';

import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';

export type ProfileIdentityProps = {
  /** Trimmed bio. Omitted when the profile has none. */
  bio: string | null;
  /** In-body display name. Omit when the title bar already shows it. */
  name?: string;
  /** Public, unlisted, or private. Omitted when missing or unknown. */
  sharableStatusId?: number | null;
  testID: string;
  visibilityTestID: string;
};

type VisibilityLabelKey =
  'misc.sharable_status.private' | 'misc.sharable_status.public' | 'misc.sharable_status.unlisted';

type VisibilityPresentation = {
  icon: ComponentProps<typeof Ionicons>['name'];
  labelKey: VisibilityLabelKey;
};

function visibilityPresentation(
  sharableStatusId: number | null | undefined
): VisibilityPresentation | null {
  switch (sharableStatusId) {
    case SharableStatusEnum.Public:
      return { icon: 'globe-outline', labelKey: 'misc.sharable_status.public' };
    case SharableStatusEnum.Unlisted:
      return { icon: 'link-outline', labelKey: 'misc.sharable_status.unlisted' };
    case SharableStatusEnum.Private:
      return { icon: 'lock-closed-outline', labelKey: 'misc.sharable_status.private' };
    default:
      return null;
  }
}

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) => ({
  bio: {
    ...typography.prose,
    color: themeStyles.textSecondary.color,
  },
  identity: {
    gap: tokens.spacing.md,
  },
  name: {
    color: themeStyles.textPrimary.color,
    fontSize: 20,
    fontWeight: '700' as const,
  },
  visibility: {
    alignItems: 'center' as const,
    flexDirection: 'row' as const,
    gap: tokens.spacing.xs,
  },
  visibilityLabel: {
    ...typography.prose,
    color: themeStyles.textSecondary.color,
  },
});

/**
 * Display name, visibility, and bio above a profile's chips. Visibility is the Public,
 * Unlisted, or Private word with an icon that restates it. The bio is secondary reading
 * type, and each line is omitted when blank.
 */
export function ProfileIdentity({
  bio,
  name,
  sharableStatusId,
  testID,
  visibilityTestID,
}: ProfileIdentityProps) {
  const { t } = useTranslation();
  const { styles: themeStyles } = useTheme();
  const styles = useThemedStyles(createStyles);
  const hasName = name !== undefined && name.length > 0;
  const hasBio = bio !== null && bio.length > 0;
  const visibility = visibilityPresentation(sharableStatusId);

  if (!hasName && !hasBio && visibility === null) {
    return null;
  }

  const visibilityLabel = visibility === null ? null : t(visibility.labelKey);

  return (
    <View style={styles.identity}>
      {hasName ? (
        <Text accessibilityRole="header" style={styles.name}>
          {name}
        </Text>
      ) : null}
      {visibility !== null && visibilityLabel !== null ? (
        <View
          accessibilityLabel={visibilityLabel}
          accessibilityRole="text"
          accessible
          style={styles.visibility}
          testID={visibilityTestID}
        >
          <Ionicons
            accessible={false}
            color={themeStyles.textSecondary.color}
            importantForAccessibility="no"
            name={visibility.icon}
            size={typography.prose.fontSize}
          />
          <Text style={styles.visibilityLabel}>{visibilityLabel}</Text>
        </View>
      ) : null}
      {hasBio ? (
        <Text style={styles.bio} testID={testID}>
          {bio}
        </Text>
      ) : null}
    </View>
  );
}
