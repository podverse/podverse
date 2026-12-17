'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { getValueForValueAgreementChoice } from '@podverse/helpers';
import { Button } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { WebLoadingSpinnerOverlay } from '../LoadingSpinner/WebLoadingSpinnerOverlay';
import { CopyMarkdown } from '../Markdown/CopyMarkdown';
import { showToast } from '../Toast/Toast';

export function BoostsAgreementDocument() {
  const t = useTranslations('boosts_agreement');
  const tTerms = useTranslations('terms_acceptance');
  const tAgreement = useTranslations('value.payment_methods.agreement');
  const locale = useLocale();
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const [agreement, setAgreement] = useState<DTOValueForValueAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [pending, setPending] = useState(false);

  const retry = useCallback(() => {
    setRetryCounter((current) => current + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setHasError(false);
    void getApiRequestService()
      .reqLegalValueForValueAgreement({ locale })
      .then((data) => {
        if (!cancelled) {
          setAgreement(data);
          setHasError(false);
        }
      })
      .catch((error: unknown) => {
        console.error('[BoostsAgreementDocument] load failed', error);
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

  const choice =
    loggedInAccount !== null && agreement !== null
      ? getValueForValueAgreementChoice(loggedInAccount.account_settings, agreement.version)
      : null;

  const handleDecision = async (accepted: boolean) => {
    if (pending || agreement === null) {
      return;
    }
    setPending(true);
    try {
      const updatedAccount =
        await getApiRequestService().reqAccountSettingsValueForValueAgreementUpdate({
          accepted,
        });
      setLoggedInAccount(updatedAccount);
    } catch (error) {
      console.error('[BoostsAgreementDocument] update failed', error);
      showToast(t('error'), 'error');
    } finally {
      setPending(false);
    }
  };

  return (
    <section style={{ minHeight: 240, position: 'relative' }}>
      {agreement !== null && !hasError ? (
        <>
          <p>{tTerms('agreement_date', { agreement_date: agreement.version })}</p>
          <CopyMarkdown markdown={agreement.markdown} />
          {loggedInAccount === null ? (
            <p>
              <Link href={ROUTES.ACCOUNT_ACCESS}>{t('sign_in')}</Link>
            </p>
          ) : (
            <>
              {choice === 'allowed' ? <p>{tAgreement('accepted')}</p> : null}
              {choice === 'opted_out' || choice === 'stale_acceptance' ? (
                <p>{tAgreement('declined')}</p>
              ) : null}
              <div style={{ display: 'flex', gap: 12 }}>
                <Button
                  disabled={pending}
                  onClick={() => {
                    void handleDecision(false);
                  }}
                  type="button"
                  variant="secondary"
                >
                  {t('no')}
                </Button>
                <Button
                  disabled={pending}
                  onClick={() => {
                    void handleDecision(true);
                  }}
                  type="button"
                  variant="primary"
                >
                  {t('yes')}
                </Button>
              </div>
            </>
          )}
        </>
      ) : null}
      {hasError ? (
        <div style={{ display: 'grid', gap: 12 }}>
          <p>{t('load_error')}</p>
          <Button onClick={retry} type="button" variant="secondary">
            {t('retry')}
          </Button>
        </div>
      ) : null}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </section>
  );
}
