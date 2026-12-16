import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { FeatureAccess } from '@podverse/helpers';

import {
  membershipGateConfirmDestination,
  membershipGateConfirmVariant,
  membershipGateMessageKeys,
  membershipGateNoticeActionKey,
} from '../../membership/membershipGateCopy';
import { useMembership } from '../../membership/useMembership';
import { useTheme } from '../../theme/useTheme';
import { Button } from '../primitives';

/**
 * Inline card for a gate that has no single action to attach to. Prefer
 * `useMembershipGate().openGate(reason)` when the user taps a gated control — that opens
 * the confirm dialog.
 *
 * Renders nothing when access is allowed. Copy matches the dialog. Login opens sign-in.
 * `membership_expired` opens Extend Membership. `needs_membership` opens the Membership
 * screen with the upgrade label. `limit_reached` uses the purchase label and opens the
 * Membership screen.
 */
export type GatedFeatureNoticeProps = {
  access: FeatureAccess;
  onRequestLogin: () => void;
  onRequestMembership: () => void;
  onRequestRenew: () => void;
  testID?: string;
};

export function GatedFeatureNotice({
  access,
  onRequestLogin,
  onRequestMembership,
  onRequestRenew,
  testID,
}: GatedFeatureNoticeProps) {
  const { t } = useTranslation();
  const membership = useMembership();
  const { styles: themeStyles, tokens } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        body: {
          color: themeStyles.textSecondary.color,
          fontSize: 14,
        },
        container: {
          backgroundColor: tokens.background.secondary,
          borderColor: themeStyles.border.borderColor,
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          gap: tokens.spacing.md,
          padding: tokens.spacing.lg,
        },
        copy: {
          gap: tokens.spacing.xs,
        },
        title: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          fontWeight: '700',
        },
      }),
    [themeStyles, tokens]
  );

  if (access.allowed) {
    return null;
  }

  const { reason } = access;
  const messageKeys = membershipGateMessageKeys(reason, 'generic');
  const actionLabel = t(membershipGateNoticeActionKey(reason, membership));
  const destination = membershipGateConfirmDestination(reason);
  const onPress =
    destination === 'login'
      ? onRequestLogin
      : destination === 'renew'
        ? onRequestRenew
        : onRequestMembership;

  return (
    <View style={styles.container} testID={testID}>
      {/* Not `accessible` as a group: that collapses the button into the block on iOS. */}
      <View accessibilityLiveRegion="polite" style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {t(messageKeys.titleKey)}
        </Text>
        <Text style={styles.body}>{t(messageKeys.bodyKey)}</Text>
      </View>
      <Button
        label={actionLabel}
        onPress={onPress}
        size="sm"
        testID={testID === undefined ? undefined : `${testID}-action`}
        variant={membershipGateConfirmVariant(reason, membership)}
      />
    </View>
  );
}
