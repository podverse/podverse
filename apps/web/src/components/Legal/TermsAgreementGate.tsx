'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type { DTOTermsAgreement } from '@podverse/helpers';
import { getCopyMarkdownDetails, getCopyMarkdownIntro } from '@podverse/helpers';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { showToast } from '../Toast/Toast';
import { AgreementScreen } from './AgreementScreen';

export function TermsAgreementGate() {
  const t = useTranslations('terms_acceptance');
  const tBoostsAgreement = useTranslations('boosts_agreement');
  const locale = useLocale();
  const router = useRouter();
  const { setLoggedInAccount } = useAccount();
  const [agreement, setAgreement] = useState<DTOTermsAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);

  const retry = useCallback(() => {
    setRetryCounter((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setHasError(false);
    void getApiRequestService()
      .reqLegalTerms({ locale })
      .then((data) => {
        if (!cancelled) {
          setAgreement(data);
          setHasError(false);
        }
      })
      .catch((error: unknown) => {
        console.error('[TermsAgreementGate] load failed', error);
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
  }, [locale, retryCounter]);

  const handleAccept = async () => {
    if (agreement === null || pending || !checked) {
      return;
    }
    setPending(true);
    try {
      await getApiRequestService().reqAccountAcceptTerms({
        terms_version: agreement.version,
      });
      const account = await getApiRequestService().reqAuthMe();
      setLoggedInAccount(account);
    } catch (error) {
      console.error('[TermsAgreementGate] accept failed', error);
      showToast(t('load_error'), 'error');
    } finally {
      setPending(false);
    }
  };

  const handleReject = () => {
    if (pending) {
      return;
    }
    router.push(ROUTES.ACCOUNT_ACCESS);
  };

  const details = agreement === null ? '' : getCopyMarkdownDetails(agreement.markdown);

  return (
    <AgreementScreen
      acceptDisabled={agreement === null || !checked}
      acceptLabel={tBoostsAgreement('accept')}
      accordionTitle={t('full_agreement')}
      checkboxChecked={checked}
      checkboxLabel={t('checkbox_label')}
      dateLabel={
        agreement === null ? null : t('agreement_date', { agreement_date: agreement.version })
      }
      errorMessage={hasError ? t('load_error') : null}
      fullMarkdown={details === '' ? null : details}
      introMarkdown={agreement === null ? null : getCopyMarkdownIntro(agreement.markdown)}
      isLoading={isLoading}
      onAccept={() => {
        void handleAccept();
      }}
      onCheckboxChange={setChecked}
      onReject={handleReject}
      onRetry={retry}
      pending={pending}
      rejectLabel={t('reject')}
      retryLabel={t('retry')}
      testId="terms-agreement"
      title={t('header')}
    />
  );
}
