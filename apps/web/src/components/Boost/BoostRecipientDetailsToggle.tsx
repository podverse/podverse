'use client';

import { Button } from '@podverse/ui';

import styles from '../../styles/components/Boost/BoostRecipientInfo.module.scss';

type Translator = (key: string) => string;

type BoostRecipientDetailsToggleProps = {
  onToggle: () => void;
  showDetails: boolean;
  tValue: Translator;
};

export const BoostRecipientDetailsToggle = ({
  onToggle,
  showDetails,
  tValue,
}: BoostRecipientDetailsToggleProps) => {
  return (
    <div className={styles.detailsToggle}>
      <Button
        aria-expanded={showDetails}
        data-testid="boost-recipient-more-info"
        onClick={onToggle}
        type="button"
        variant="link"
      >
        {showDetails ? tValue('recipient.show_less_info') : tValue('recipient.show_more_info')}
      </Button>
    </div>
  );
};
