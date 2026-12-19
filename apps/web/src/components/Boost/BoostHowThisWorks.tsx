import { useTranslations } from 'next-intl';

import type { MetaBoost } from '@podverse/v4v-metaboost';

import { BoostMetaBoostInfo } from './BoostMetaBoostInfo';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

type BoostHowThisWorksProps = {
  hasLnaddressRecipient: boolean;
  hasNodeRecipient: boolean;
  metaBoost: MetaBoost | null;
  termsOfServiceUrl: string | null;
};

export const BoostHowThisWorks = ({
  hasLnaddressRecipient,
  hasNodeRecipient,
  metaBoost,
  termsOfServiceUrl,
}: BoostHowThisWorksProps) => {
  const tValue = useTranslations('value');

  if (metaBoost !== null) {
    return (
      <div className={styles.howThisWorks} data-testid="boost-how-this-works">
        <p>{tValue('boost_messages.how_this_works_metaboost')}</p>
        <BoostMetaBoostInfo boostNodeUrl={metaBoost.node} termsOfServiceUrl={termsOfServiceUrl} />
      </div>
    );
  }

  return (
    <div className={styles.howThisWorks} data-testid="boost-how-this-works">
      {hasNodeRecipient ? <p>{tValue('boost_messages.how_this_works_lightning_node')}</p> : null}
      {hasLnaddressRecipient ? (
        <p>{tValue('boost_messages.how_this_works_lightning_address')}</p>
      ) : null}
    </div>
  );
};
