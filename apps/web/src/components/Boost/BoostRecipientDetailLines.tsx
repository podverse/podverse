import type { BoostRecipientDetailSource } from '@podverse/v4v-helpers';

import { boostRecipientDetailLines } from './boostRecipientDetailCopy';

import styles from '../../styles/components/Boost/BoostRecipientInfoRow.module.scss';

type Translator = (key: string) => string;

type BoostRecipientDetailLinesProps = {
  recipient: BoostRecipientDetailSource;
  tValue: Translator;
  tMisc: Translator;
};

export const BoostRecipientDetailLines = ({
  recipient,
  tValue,
  tMisc,
}: BoostRecipientDetailLinesProps) => {
  const lines = boostRecipientDetailLines(recipient, tValue, tMisc);
  return (
    <dl className={styles.details}>
      {lines.map((line) => (
        <div key={line.kind} className={styles.detailLine}>
          <dt>{line.label}</dt>
          <dd>{line.value}</dd>
        </div>
      ))}
    </dl>
  );
};
