'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { isBoostsAgreementAcceptReady, splitBoostsAgreementMarkdown } from '@podverse/helpers';
import { Accordion, Button, CheckboxField, FormPrimaryActions, FormStack } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { WebLoadingSpinnerOverlay } from '../LoadingSpinner/WebLoadingSpinnerOverlay';
import { CopyMarkdown } from '../Markdown/CopyMarkdown';
import { showToast } from '../Toast/Toast';

import styles from './BoostsAgreementDocument.module.scss';

export function BoostsAgreementDocument() {
  const t = useTranslations('boosts_agreement');
  const tMisc = useTranslations('misc');
  const tTerms = useTranslations('terms_acceptance');
  const locale = useLocale();
  const router = useRouter();
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const [agreement, setAgreement] = useState<DTOValueForValueAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [pending, setPending] = useState(false);
  const [checkboxChecked, setCheckboxChecked] = useState(false);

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

  const sections = agreement === null ? null : splitBoostsAgreementMarkdown(agreement.markdown);
  const acceptReady = isBoostsAgreementAcceptReady({ checkboxChecked, sections });

  const leaveWithoutSaving = (): void => {
    router.push(ROUTES.BOOSTS);
  };

  const handleAccept = async () => {
    if (pending || agreement === null || !acceptReady) {
      return;
    }
    setPending(true);
    try {
      const updatedAccount =
        await getApiRequestService().reqAccountSettingsValueForValueAgreementUpdate({
          accepted: true,
        });
      setLoggedInAccount(updatedAccount);
      router.push(ROUTES.BOOSTS);
    } catch (error) {
      console.error('[BoostsAgreementDocument] update failed', error);
      showToast(t('error'), 'error');
    } finally {
      setPending(false);
    }
  };

  return (
    <section className={styles.section}>
      {agreement !== null && !hasError ? (
        <FormStack>
          <p className={styles.date}>
            {tTerms('agreement_date', { agreement_date: agreement.version })}
          </p>
          {sections !== null ? (
            <>
              <Accordion header={t('how_it_works')}>
                <CopyMarkdown markdown={sections.howItWorks} variant="legal" />
              </Accordion>
              <Accordion header={t('terms_and_conditions')}>
                <CopyMarkdown markdown={sections.terms} variant="legal" />
              </Accordion>
            </>
          ) : (
            <CopyMarkdown markdown={agreement.markdown} variant="legal" />
          )}
          {loggedInAccount === null ? (
            <p>
              <Link href={ROUTES.ACCOUNT_ACCESS}>{t('sign_in')}</Link>
            </p>
          ) : (
            <>
              <CheckboxField
                checked={checkboxChecked}
                id="boosts-agreement-checkbox"
                label={t('checkbox_label')}
                onChange={setCheckboxChecked}
              />
              <FormPrimaryActions>
                <Button
                  disabled={pending}
                  onClick={leaveWithoutSaving}
                  type="button"
                  variant="secondary"
                >
                  {tMisc('cancel')}
                </Button>
                <Button
                  disabled={pending || !acceptReady}
                  onClick={() => {
                    void handleAccept();
                  }}
                  type="button"
                  variant="primary"
                >
                  {t('accept')}
                </Button>
              </FormPrimaryActions>
            </>
          )}
        </FormStack>
      ) : null}
      {hasError ? (
        <FormStack>
          <p>{t('load_error')}</p>
          <Button onClick={retry} type="button" variant="secondary">
            {t('retry')}
          </Button>
        </FormStack>
      ) : null}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </section>
  );
}
