'use client';

import type { BoostSendSummary as BoostSendSummaryModel } from '@podverse/v4v-helpers';

import styles from '../../styles/components/Boost/BoostForm.module.scss';

type Translator = (key: string, values?: Record<string, string | number>) => string;

type BoostSendSummaryProps = {
  summary: BoostSendSummaryModel;
  amount: number;
  denomination: string;
  senderName: string;
  message: string;
  methodLabel: string;
  tValue: Translator;
  tMisc: Translator;
};

const outcomeHeading = (outcome: BoostSendSummaryModel['outcome'], tValue: Translator): string => {
  switch (outcome) {
    case 'success':
      return tValue('boost_messages.outcome_success');
    case 'partial':
      return tValue('boost_messages.outcome_partial');
    case 'failure':
      return tValue('boost_messages.outcome_failure');
  }
};

const outcomeClassName = (outcome: BoostSendSummaryModel['outcome']): string => {
  switch (outcome) {
    case 'success':
      return styles.outcomeSuccess ?? '';
    case 'partial':
      return styles.outcomePartial ?? '';
    case 'failure':
      return styles.outcomeFailure ?? '';
  }
};

export const BoostSendSummary = ({
  summary,
  amount,
  denomination,
  senderName,
  message,
  methodLabel,
  tValue,
  tMisc,
}: BoostSendSummaryProps) => {
  const heading = outcomeHeading(summary.outcome, tValue);
  const counts = tValue('boost_messages.outcome_counts_amount', {
    amount: summary.sentSats,
    denomination,
    succeeded: summary.succeeded,
    total: summary.total,
  });

  return (
    <div className={styles.sendSummary} data-testid="boost-send-summary">
      <h3
        aria-live="polite"
        className={outcomeClassName(summary.outcome)}
        data-testid="boost-send-summary-heading"
      >
        {heading}
      </h3>
      <p data-testid="boost-send-summary-counts">{counts}</p>
      {methodLabel !== '' ? (
        <>
          <p className={styles.sendSummaryLabel}>{tValue('payment_methods.methods_label')}</p>
          <p data-testid="boost-send-summary-method">{methodLabel}</p>
        </>
      ) : null}
      <p className={styles.sendSummaryLabel}>{tValue('send_to.creator')}</p>
      <p data-testid="boost-send-summary-amount">
        {amount} {denomination}
      </p>
      <p className={styles.sendSummaryLabel}>{tValue('your_name')}</p>
      <p data-testid="boost-send-summary-name">
        {senderName.trim() !== '' ? senderName : tMisc('anonymous')}
      </p>
      <p className={styles.sendSummaryLabel}>{tValue('message')}</p>
      <p data-testid="boost-send-summary-message">
        {message.trim() !== '' ? message : tMisc('optional')}
      </p>
    </div>
  );
};
