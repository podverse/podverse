'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@podverse/ui';
import { boostRailDenominationKey, compactBoostRecipientLabel } from '@podverse/v4v-helpers';

import { WebLoadingSpinnerDecorativeSmall } from '../LoadingSpinner/WebLoadingSpinnerDecorative';
import { BoostRecipientDetailLines } from './BoostRecipientDetailLines';
import { BoostRecipientDetailsToggle } from './BoostRecipientDetailsToggle';
import type { RecipientStatus } from './types.js';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

type Translator = (key: string, values?: Record<string, string | number>) => string;

type BoostRecipientStatusListProps = {
  recipientStatuses: RecipientStatus[];
  tValue: Translator;
  selectedValueKey?: string | null;
  retryDisabled?: boolean;
  onRetryRecipient?: (recipientId: string) => void;
};

export const BoostRecipientStatusList = ({
  recipientStatuses,
  tValue,
  selectedValueKey = null,
  retryDisabled = false,
  onRetryRecipient,
}: BoostRecipientStatusListProps) => {
  const [showDetails, setShowDetails] = useState(false);
  const tMisc = useTranslations('misc');

  if (recipientStatuses.length === 0) {
    return null;
  }

  const denominationCatalogKey = boostRailDenominationKey(selectedValueKey ?? 'lightning');
  const denominationKey =
    denominationCatalogKey === null
      ? 'types.lightning.denomination'
      : denominationCatalogKey.replace(/^value\./, '');

  return (
    <div className={styles.recipientStatusBlock}>
      <div className={styles.recipientStatusList}>
        {recipientStatuses.map((recipient) => (
          <div key={recipient.id} className={styles.recipientStatusItem}>
            <div className={styles.recipientStatusMeta}>
              <div>{compactBoostRecipientLabel(recipient.name, recipient.address)}</div>
              {showDetails ? (
                <BoostRecipientDetailLines
                  recipient={{
                    address: recipient.address,
                    customKey: recipient.custom_key,
                    customValue: recipient.custom_value,
                    fee: recipient.fee,
                    normalizedSplit: recipient.normalized_split,
                    split: recipient.split,
                    type: recipient.recipient_type ?? recipient.type,
                  }}
                  tValue={tValue}
                  tMisc={tMisc}
                />
              ) : null}
            </div>
            <div className={styles.recipientStatusAmount}>
              {recipient.final_amount} {tValue(denominationKey)}
            </div>
            <div className={styles[`status_${recipient.status}`]}>
              {recipient.status === 'pending' && tValue('boost_messages.status_pending')}
              {recipient.status === 'paying' && (
                <span className={styles.statusPayingRow}>
                  {tValue('boost_messages.status_paying')}
                  <WebLoadingSpinnerDecorativeSmall />
                </span>
              )}
              {recipient.status === 'success' && tValue('boost_messages.status_success')}
              {recipient.status === 'failed' && (
                <>
                  {tValue('boost_messages.status_failed')}
                  {recipient.errorDetails !== undefined && recipient.errorDetails.length > 0
                    ? recipient.errorDetails.map((line, idx) => (
                        <div key={idx} className={styles.recipientStatusError}>
                          {idx === 0
                            ? line
                            : tValue('boost_messages.retry_attempt', { number: idx + 1 }) + line}
                        </div>
                      ))
                    : null}
                  {recipient.errorDetails === undefined &&
                    recipient.error !== undefined &&
                    recipient.error !== '' &&
                    recipient.error !== tValue('boost_messages.status_failed') && (
                      <div className={styles.recipientStatusError}>{recipient.error}</div>
                    )}
                  {recipient.errorProviderMessage !== undefined &&
                    recipient.errorProviderMessage !== '' &&
                    (recipient.error === undefined ||
                      !recipient.error.includes(recipient.errorProviderMessage)) &&
                    (recipient.errorDetails === undefined ||
                      recipient.errorDetails.length === 0) && (
                      <div className={styles.recipientStatusError}>
                        {recipient.errorProviderMessage}
                      </div>
                    )}
                  {onRetryRecipient !== undefined ? (
                    <Button
                      disabled={retryDisabled}
                      onClick={() => {
                        onRetryRecipient(recipient.id);
                      }}
                      type="button"
                      variant="secondary"
                    >
                      {tValue('boost_messages.retry')}
                    </Button>
                  ) : null}
                </>
              )}
              {recipient.status === 'paying' &&
                recipient.errorDetails !== undefined &&
                recipient.errorDetails.length > 0 && (
                  <div className={styles.recipientStatusError}>
                    {recipient.errorDetails.map((line, idx) => (
                      <div key={idx}>
                        {idx === 0
                          ? line
                          : tValue('boost_messages.retry_attempt', { number: idx + 1 }) + line}
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        ))}
      </div>
      <BoostRecipientDetailsToggle
        onToggle={() => setShowDetails((current) => !current)}
        showDetails={showDetails}
        tValue={tValue}
      />
    </div>
  );
};
