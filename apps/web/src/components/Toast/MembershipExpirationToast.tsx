'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import {
  deriveMembershipState,
  getMembershipExpiryDismissalKey,
  getMembershipExpiryNotice,
  isMembershipExpiredNoticeDismissed,
  membershipExpiredDismissalStoredValue,
} from '@podverse/helpers';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import {
  readMembershipExpiryDismissal,
  subscribeMembershipExpiryDismissal,
  writeMembershipExpiryDismissal,
} from '../../utils/membership/membershipExpiryDismissal';
import { dismissToast, showToastCustom } from './Toast';

export function MembershipExpirationToast() {
  const { loggedInAccount } = useAccount();
  const t = useTranslations('membership');
  const tMisc = useTranslations('misc');
  const router = useRouter();
  const toastIdRef = useRef<string | null>(null);
  const [stored, setStored] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const sync = () => {
      setStored(readMembershipExpiryDismissal());
    };
    sync();
    return subscribeMembershipExpiryDismissal(sync);
  }, []);

  useEffect(() => {
    const clearToast = () => {
      if (toastIdRef.current) {
        dismissToast(toastIdRef.current);
        toastIdRef.current = null;
      }
    };

    if (stored === undefined) {
      clearToast();
      return;
    }

    if (!loggedInAccount) {
      clearToast();
      return;
    }

    const membership = deriveMembershipState(loggedInAccount);
    if (!membership.expiresAt) {
      clearToast();
      return;
    }

    const isFreeTrial = membership.tier === 'trial';
    const expirationDate = new Date(membership.expiresAt);
    const expiryNotice = getMembershipExpiryNotice(membership);
    const dismissalKey = getMembershipExpiryDismissalKey(expiryNotice, membership.expiresAt);
    const isExpired = expiryNotice.status === 'expired';
    const isExpiringSoon = expiryNotice.status === 'expiring_soon';
    const expiringDismissed = dismissalKey !== null && stored === dismissalKey;

    const membershipType = isFreeTrial ? t('free_trial') : t('premium_membership');
    const expirationDateFormatted = expirationDate.toLocaleDateString();

    const handleDismissExpired = () => {
      writeMembershipExpiryDismissal(membershipExpiredDismissalStoredValue(new Date()));
      clearToast();
    };

    const handleDismissExpiring = () => {
      if (dismissalKey !== null) {
        writeMembershipExpiryDismissal(dismissalKey);
      }
      clearToast();
    };

    if (isExpired && !isMembershipExpiredNoticeDismissed(stored, new Date())) {
      clearToast();
      const expiredMessage = t(
        membership.tier === 'premium'
          ? 'membership_expired_danger'
          : 'membership_expired_danger_trial',
        { type: membershipType }
      );
      const linkText = t('membership_link_text');

      showToastCustom(
        {
          LinkComponent: Link,
          dismissButtonAriaLabel: tMisc('dismiss'),
          linkHref: ROUTES.MEMBERSHIP,
          linkText,
          message: expiredMessage,
          onDismiss: handleDismissExpired,
          onLinkClick: () => {
            handleDismissExpired();
            router.push(ROUTES.MEMBERSHIP);
          },
        },
        'danger'
      ).then((id) => {
        toastIdRef.current = id;
      });
      return;
    }

    if (isExpiringSoon && dismissalKey !== null && !expiringDismissed) {
      clearToast();
      const warningMessage = t(
        membership.tier === 'premium'
          ? 'membership_expiring_warning'
          : 'membership_expiring_warning_trial',
        {
          type: membershipType,
          date: expirationDateFormatted,
        }
      );
      const linkText = t('membership_link_text');

      showToastCustom(
        {
          LinkComponent: Link,
          dismissButtonAriaLabel: tMisc('dismiss'),
          linkHref: ROUTES.MEMBERSHIP,
          linkText,
          message: warningMessage,
          onDismiss: handleDismissExpiring,
          onLinkClick: () => {
            handleDismissExpiring();
            router.push(ROUTES.MEMBERSHIP);
          },
        },
        'warning'
      ).then((id) => {
        toastIdRef.current = id;
      });
      return;
    }

    clearToast();
  }, [loggedInAccount, router, stored, t, tMisc]);

  return null;
}
