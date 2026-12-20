'use client';

import { useTranslations } from 'next-intl';

import type { AppValueRecipient } from '@podverse/helpers';
import { compactBoostRecipientLabel } from '@podverse/v4v-helpers';

import { BoostRecipientDetailLines } from './BoostRecipientDetailLines';

import styles from '../../styles/components/Boost/BoostRecipientInfoRow.module.scss';

type RecipientRow = {
  address: string;
  custom_key?: string | null;
  custom_value?: string | null;
  fee?: boolean;
  name?: string | null;
  normalized_split: number;
  split?: number | null;
  type?: string;
  final_amount: number;
};

type BoostRecipientInfoRowProps = {
  recipient: AppValueRecipient | RecipientRow;
  showDetails?: boolean;
  showPercentColumn?: boolean;
};

export const BoostRecipientInfoRow = ({
  recipient,
  showDetails = false,
  showPercentColumn = true,
}: BoostRecipientInfoRowProps) => {
  const tValue = useTranslations('value');
  const tMisc = useTranslations('misc');
  const label = compactBoostRecipientLabel(recipient.name, recipient.address);

  return (
    <tr className={styles.row}>
      <td>
        <div>{label}</div>
        {showDetails ? (
          <BoostRecipientDetailLines
            recipient={{
              address: recipient.address,
              customKey: recipient.custom_key,
              customValue: recipient.custom_value,
              fee: 'fee' in recipient && recipient.fee === true,
              normalizedSplit: recipient.normalized_split,
              split: 'split' in recipient ? recipient.split : recipient.normalized_split,
              type: recipient.type ?? '',
            }}
            tValue={tValue}
            tMisc={tMisc}
          />
        ) : null}
      </td>
      {showPercentColumn && <td className={styles.percent}>{recipient.normalized_split}</td>}
      <td className={styles.amount}>{recipient.final_amount}</td>
    </tr>
  );
};
