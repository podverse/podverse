import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import {
  APP_ROUTES,
  deriveMembershipState,
  getMembershipExpiryNotice,
  LAPSED_MEMBERSHIP_COMPARISON_ROWS,
} from '@podverse/helpers';
import { FeatureComparison, MainColumnStack, MainHeader, MainSidebarLayout } from '@podverse/ui';

import { MainWrapper } from '../../../components/Main/MainWrapper';
import { buildNoindexMetadata } from '../../../lib/seo/buildNoindexMetadata';
import { getSSRLoggedInAccount } from '../../../utils/auth/ssrAuth';

import styles from '../../../styles/app/membership/Membership.module.scss';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return buildNoindexMetadata();
}

export default async function MembershipLapsedPage() {
  const account = await getSSRLoggedInAccount();
  const notice = getMembershipExpiryNotice(deriveMembershipState(account));
  if (notice.status !== 'expired') {
    redirect(APP_ROUTES.MEMBERSHIP);
  }

  const t = await getTranslations('membership');
  const tMisc = await getTranslations('misc');
  const tRoot = await getTranslations();
  const expiredName = t('lapsed_comparison.column_expired');
  const activeName = t('lapsed_comparison.column_active');
  const lapsedRowName = (id: (typeof LAPSED_MEMBERSHIP_COMPARISON_ROWS)[number]['id']): string => {
    if (id === 'subscribe') {
      return t('comparison.subscribe');
    }
    if (id === 'downloads') {
      return t('comparison.download');
    }
    if (id === 'mark_played') {
      return t('comparison.mark_played');
    }
    if (id === 'notifications') {
      return tMisc('notifications');
    }
    if (id === 'api_keys') {
      return t('comparison.api_keys');
    }
    return tRoot(`membership.lapsed_comparison.rows.${id}`);
  };

  return (
    <>
      <MainHeader title={expiredName} />
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack>
            <div data-testid="lapsed-comparison-table">
              <FeatureComparison
                className={styles.comparisonTable}
                features={LAPSED_MEMBERSHIP_COMPARISON_ROWS.map((row) => ({
                  available: { expired: row.expired, active: row.active },
                  name: lapsedRowName(row.id),
                }))}
                labels={{
                  available: tMisc('available'),
                  comingSoon: t('coming_soon'),
                  feature: t('feature'),
                  legends: [],
                }}
                tiers={[
                  { id: 'expired', name: expiredName },
                  { id: 'active', name: activeName },
                ]}
              />
            </div>
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    </>
  );
}
