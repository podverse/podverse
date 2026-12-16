'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { getCopyMarkdownDetails, getCopyMarkdownIntro } from '@podverse/helpers';

import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { showToast } from '../Toast/Toast';
import { AgreementScreen } from './AgreementScreen';

type ValueForValueAgreementGateProps = {
  onDecided?: () => void;
};

export function ValueForValueAgreementGate({ onDecided }: ValueForValueAgreementGateProps) {
  const t = useTranslations('value_for_value_agreement');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const [agreement, setAgreement] = useState<DTOValueForValueAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [pending, setPending] = useState(false);
  const accountIdText = loggedInAccount?.id_text ?? null;

  const retry = useCallback(() => {
    setRetryCounter((current) => current + 1);
  }, []);

  useEffect(() => {
    if (accountIdText === null) {
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setHasError(false);
    void getApiRequestService()
      .reqLegalValueForValueAgreement()
      .then((data) => {
        if (!cancelled) {
          setAgreement(data);
          setHasError(false);
        }
      })
      .catch((error: unknown) => {
        console.error('[ValueForValueAgreementGate] load failed', error);
        if (!cancelled) {
          setHasError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [accountIdText, retryCounter]);

  const handleDecision = async (accepted: boolean) => {
    if (pending || (accepted && agreement === null)) {
      return;
    }
    setPending(true);
    try {
      const updatedAccount =
        await getApiRequestService().reqAccountSettingsValueForValueAgreementUpdate({
          accepted,
        });
      setLoggedInAccount(updatedAccount);
      onDecided?.();
    } catch (error) {
      console.error('[ValueForValueAgreementGate] update failed', error);
      showToast(t('error'), 'error');
    } finally {
      setPending(false);
    }
  };

  const details = agreement === null ? '' : getCopyMarkdownDetails(agreement.markdown);

  return (
    <AgreementScreen
      acceptDisabled={agreement === null}
      acceptLabel={t('yes')}
      accordionTitle={t('how_it_works')}
      dateLabel={null}
      errorMessage={hasError ? t('load_error') : null}
      fullMarkdown={details === '' ? null : details}
      introMarkdown={agreement === null ? null : getCopyMarkdownIntro(agreement.markdown)}
      isLoading={isLoading}
      onAccept={() => {
        void handleDecision(true);
      }}
      onReject={() => {
        void handleDecision(false);
      }}
      onRetry={retry}
      pending={pending}
      rejectLabel={t('no')}
      retryLabel={t('retry')}
      testId="value-for-value-agreement"
      title={t('title')}
    />
  );
}
