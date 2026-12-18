import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  getMembershipExpiryDismissalKey,
  getMembershipExpiryNotice,
  isMembershipExpiredNoticeDismissed,
  membershipExpiredDismissalStoredValue,
} from '@podverse/helpers';

import { useMembership } from '../../membership/useMembership';
import { getPref, setPref } from '../../prefs/prefsStore';
import {
  bottomChromeStripContainerLayout,
  bottomChromeStripTextStyle,
} from '../../theme/bottomChromeStrip';
import { useTheme } from '../../theme/useTheme';
import { setMembershipExpiryStripVisible } from './membershipExpiryStripPresence';

/**
 * Slim strip above the mini player when membership is expiring soon or has expired. Lives in the
 * persistent bottom chrome so it stays fixed across stack pushes and never displaces screen content.
 *
 * An expiring-soon dismissal is the key for that expiry. An expired dismissal is the stored week
 * from the dismiss instant. Both live in the same pref. The More screen keeps a row for a lapsed
 * member. Tapping the message opens Membership. When the membership is expired, More info opens
 * the comparison table and does not dismiss the strip. The dismiss control hides the strip.
 */
export type MembershipExpiredBannerProps = {
  onMoreInfo: () => void;
  onRenew: () => void;
};

export function MembershipExpiredBanner({ onMoreInfo, onRenew }: MembershipExpiredBannerProps) {
  const { t } = useTranslation();
  const membership = useMembership();
  const { tokens } = useTheme();
  const notice = getMembershipExpiryNotice(membership);
  const dismissalKey = getMembershipExpiryDismissalKey(notice, membership.expiresAt);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(
    notice.status !== 'expired' && notice.status !== 'expiring_soon'
  );
  const expiredDismissed = isMembershipExpiredNoticeDismissed(dismissedFor, new Date());

  useEffect(() => {
    if (notice.status !== 'expired' && notice.status !== 'expiring_soon') {
      setIsHydrated(true);
      return;
    }

    let isActive = true;
    setIsHydrated(false);

    void getPref('membership.expiry_dismissed_for').then((stored) => {
      if (isActive) {
        setDismissedFor(stored);
        setIsHydrated(true);
      }
    });

    return () => {
      isActive = false;
    };
  }, [notice.status]);

  const onDismiss = useCallback(() => {
    if (notice.status === 'expired') {
      const stored = membershipExpiredDismissalStoredValue(new Date());
      setDismissedFor(stored);
      void setPref('membership.expiry_dismissed_for', stored);
      return;
    }
    if (dismissalKey === null) {
      return;
    }
    setDismissedFor(dismissalKey);
    void setPref('membership.expiry_dismissed_for', dismissalKey);
  }, [dismissalKey, notice.status]);

  const isVisible = useMemo(() => {
    if (notice.status === 'none' || !isHydrated) {
      return false;
    }
    if (notice.status === 'expiring_soon') {
      if (dismissalKey !== null && dismissedFor === dismissalKey) {
        return false;
      }
      if (notice.daysRemaining === null) {
        return false;
      }
    }
    if (notice.status === 'expired' && expiredDismissed) {
      return false;
    }
    return notice.status === 'expired' || notice.status === 'expiring_soon';
  }, [dismissalKey, dismissedFor, expiredDismissed, isHydrated, notice]);

  useLayoutEffect(() => {
    setMembershipExpiryStripVisible(isVisible);
  }, [isVisible]);

  useLayoutEffect(() => {
    return () => {
      setMembershipExpiryStripVisible(false);
    };
  }, []);

  const isExpired = notice.status === 'expired';
  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          alignItems: 'center',
          backgroundColor: isExpired ? tokens.background.error : tokens.background.warning,
          borderTopColor: isExpired ? tokens.border.error : tokens.border.warning,
          borderTopWidth: StyleSheet.hairlineWidth,
          flexDirection: 'row',
          gap: tokens.spacing.sm,
          ...bottomChromeStripContainerLayout(tokens.spacing),
        },
        dismiss: {
          ...bottomChromeStripTextStyle(),
          color: isExpired ? tokens.text.danger : tokens.text.warning,
          paddingHorizontal: tokens.spacing.xs,
        },
        dismissPressable: {
          alignSelf: 'stretch',
          flexShrink: 0,
          justifyContent: 'center',
        },
        message: {
          ...bottomChromeStripTextStyle(),
          color: isExpired ? tokens.text.danger : tokens.text.warning,
          minWidth: 0,
        },
        messagePressable: {
          alignSelf: 'stretch',
          flex: 1,
          justifyContent: 'center',
          minWidth: 0,
        },
        moreInfo: {
          ...bottomChromeStripTextStyle(),
          color: isExpired ? tokens.text.danger : tokens.text.warning,
        },
        moreInfoPressable: {
          alignSelf: 'stretch',
          flexShrink: 0,
          justifyContent: 'center',
        },
      }),
    [isExpired, tokens]
  );

  if (!isVisible) {
    return null;
  }

  let message: string;
  switch (notice.status) {
    case 'expired':
      message = t('membership.gate.banner_message');
      break;
    case 'expiring_soon': {
      const daysRemaining = notice.daysRemaining;
      if (daysRemaining === null) {
        return null;
      }
      // Singular and plural are separate keys: next-intl on web and i18next disagree on suffixes.
      message =
        daysRemaining === 1
          ? t('membership.gate.banner_message_expiring_tomorrow')
          : t('membership.gate.banner_message_expiring_soon', { days: daysRemaining });
      break;
    }
    default:
      return null;
  }

  return (
    <View
      accessibilityLiveRegion="polite"
      style={styles.container}
      testID="membership-expired-banner"
    >
      <Pressable
        accessibilityLabel={message}
        accessibilityRole="button"
        onPress={onRenew}
        style={styles.messagePressable}
        testID="membership-expired-banner-renew"
      >
        <Text numberOfLines={1} style={styles.message}>
          {message}
        </Text>
      </Pressable>
      {isExpired ? (
        <Pressable
          accessibilityLabel={t('membership.lapsed_comparison.more_info')}
          accessibilityRole="button"
          onPress={onMoreInfo}
          style={styles.moreInfoPressable}
          testID="membership-expired-banner-more-info"
        >
          <Text numberOfLines={1} style={styles.moreInfo}>
            {t('membership.lapsed_comparison.more_info')}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityLabel={t('membership.gate.banner_dismiss')}
        accessibilityRole="button"
        onPress={onDismiss}
        style={styles.dismissPressable}
        testID="membership-expired-banner-dismiss"
      >
        <Text style={styles.dismiss}>✕</Text>
      </Pressable>
    </View>
  );
}
