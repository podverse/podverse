'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import {
  deriveMembershipState,
  getMembershipExpiryNotice,
  isMembershipExpiredNoticeDismissed,
  membershipExpiredDismissalStoredValue,
  membershipPurchaseAction,
  membershipPurchaseMessageKey,
} from '@podverse/helpers';
import { Banner } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import {
  readMembershipExpiryDismissal,
  subscribeMembershipExpiryDismissal,
  writeMembershipExpiryDismissal,
} from '../../utils/membership/membershipExpiryDismissal';

import styles from './MembershipExpiredBanner.module.scss';

export const MembershipExpiredBanner = () => {
  const t = useTranslations('membership');
  const { loggedInAccount } = useAccount();
  const [stored, setStored] = useState<string | null | undefined>(undefined);
  const membership = deriveMembershipState(loggedInAccount);
  const notice = getMembershipExpiryNotice(membership);

  useEffect(() => {
    const sync = () => {
      setStored(readMembershipExpiryDismissal());
    };
    sync();
    return subscribeMembershipExpiryDismissal(sync);
  }, []);

  if (
    stored === undefined ||
    notice.status !== 'expired' ||
    isMembershipExpiredNoticeDismissed(stored, new Date())
  ) {
    return null;
  }

  return (
    <div data-testid="membership-expired-banner">
      <Banner
        variant="danger"
        role="status"
        message={t('membership_expired')}
        action={
          <span className={styles.actions}>
            <Link data-testid="membership-expired-banner-more-info" href={ROUTES.MEMBERSHIP_LAPSED}>
              {t('lapsed_comparison.more_info')}
            </Link>
            <Link href={ROUTES.MEMBERSHIP_RENEW}>
              {t(membershipPurchaseMessageKey(membershipPurchaseAction(membership)))}
            </Link>
            <button
              type="button"
              className={styles.dismiss}
              onClick={() => {
                writeMembershipExpiryDismissal(membershipExpiredDismissalStoredValue(new Date()));
              }}
            >
              {t('gate.banner_dismiss')}
            </button>
          </span>
        }
      />
    </div>
  );
};
