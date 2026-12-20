import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { getMembershipExpiryNotice, LAPSED_MEMBERSHIP_COMPARISON_ROWS } from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import { LapsedComparisonTable } from '../../components/membership/LapsedComparisonTable';
import { MobileScreenContainer } from '../../components/screen/MobileScreenContainer';
import { LoadingSection } from '../../components/state/LoadingSection';
import { useMembership } from '../../membership/useMembership';
import type { MoreStackParamList } from '../../navigation';
import { MORE_STACK_ROUTES } from '../../navigation';

const lapsedRowName = (
  t: (key: string) => string,
  id: (typeof LAPSED_MEMBERSHIP_COMPARISON_ROWS)[number]['id']
): string => {
  if (id === 'subscribe') {
    return t('membership.comparison.subscribe');
  }
  if (id === 'downloads') {
    return t('membership.comparison.download');
  }
  if (id === 'mark_played') {
    return t('membership.comparison.mark_played');
  }
  if (id === 'notifications') {
    return t('misc.notifications');
  }
  if (id === 'api_keys') {
    return t('membership.comparison.api_keys');
  }
  return t(`membership.lapsed_comparison.rows.${id}`);
};

/**
 * Expired accounts see what they keep beside an active Trial or Premium.
 * Signed-out people and every other notice go to Membership.
 * A null account is still loading.
 */
export function LapsedComparisonScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { account, status } = useAuth();
  const membership = useMembership();
  const notice = getMembershipExpiryNotice(membership);
  const isWaiting = status === 'unknown' || (status === 'authenticated' && account === null);
  const showTable = !isWaiting && status !== 'anonymous' && notice.status === 'expired';

  useEffect(() => {
    if (isWaiting) {
      return;
    }
    if (status === 'anonymous' || notice.status !== 'expired') {
      navigation.replace(MORE_STACK_ROUTES.MoreMembership);
    }
  }, [isWaiting, navigation, notice.status, status]);

  if (isWaiting) {
    return (
      <MobileScreenContainer scrollEnabled={false} testID="lapsed-comparison-screen">
        <LoadingSection testID="lapsed-comparison-loading" />
      </MobileScreenContainer>
    );
  }

  return (
    <MobileScreenContainer testID="lapsed-comparison-screen">
      {showTable ? (
        <LapsedComparisonTable
          activeLabel={t('membership.lapsed_comparison.column_active')}
          availableLabel={t('misc.available')}
          expiredLabel={t('membership.lapsed_comparison.column_expired')}
          featureLabel={t('membership.feature')}
          rows={LAPSED_MEMBERSHIP_COMPARISON_ROWS.map((row) => ({
            active: row.active,
            expired: row.expired,
            id: row.id,
            name: lapsedRowName(t, row.id),
          }))}
        />
      ) : null}
    </MobileScreenContainer>
  );
}
