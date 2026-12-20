'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type { DTOTasteProfileAgreement } from '@podverse/helpers';
import {
  getCopyMarkdownDetails,
  getCopyMarkdownIntro,
  isTasteProfileConsentOptOutDestructive,
} from '@podverse/helpers';

import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { showToast } from '../Toast/Toast';
import { AgreementScreen } from './AgreementScreen';
import { ModalTasteProfileConsentOptOut } from './ModalTasteProfileConsentOptOut';

type TasteProfileAgreementGateProps = {
  onDecided?: () => void;
};

export function TasteProfileAgreementGate({ onDecided }: TasteProfileAgreementGateProps) {
  const t = useTranslations('taste_profile_consent');
  const tBoostsAgreement = useTranslations('boosts_agreement');
  const tTasteProfile = useTranslations('taste_profile');
  const tTerms = useTranslations('terms_acceptance');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const [agreement, setAgreement] = useState<DTOTasteProfileAgreement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [pending, setPending] = useState(false);
  const [checked, setChecked] = useState(false);
  const [isOptOutConfirmOpen, setIsOptOutConfirmOpen] = useState(false);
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
      .reqLegalTasteProfileAgreement()
      .then((data) => {
        if (!cancelled) {
          setAgreement(data);
          setHasError(false);
        }
      })
      .catch((error: unknown) => {
        console.error('[TasteProfileAgreementGate] load failed', error);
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
    if (pending || (accepted && (agreement === null || !checked))) {
      return;
    }
    setPending(true);
    try {
      const updatedAccount = await getApiRequestService().reqAccountSettingsListenStatsUpdate({
        accepted,
      });
      setLoggedInAccount(updatedAccount);
      onDecided?.();
    } catch (error) {
      console.error('[TasteProfileAgreementGate] update failed', error);
      showToast(t('error'), 'error');
    } finally {
      setPending(false);
    }
  };

  const details = agreement === null ? '' : getCopyMarkdownDetails(agreement.markdown);

  return (
    <>
      <AgreementScreen
        acceptDisabled={agreement === null || !checked}
        acceptLabel={t('yes')}
        accordionTitle={tBoostsAgreement('how_it_works')}
        checkboxChecked={checked}
        checkboxLabel={t('checkbox_label')}
        dateLabel={
          agreement === null
            ? null
            : tTerms('agreement_date', { agreement_date: agreement.version })
        }
        errorMessage={hasError ? t('load_error') : null}
        fullMarkdown={details === '' ? null : details}
        introMarkdown={agreement === null ? null : getCopyMarkdownIntro(agreement.markdown)}
        isLoading={isLoading}
        onAccept={() => {
          void handleDecision(true);
        }}
        onCheckboxChange={setChecked}
        onReject={() => {
          if (isTasteProfileConsentOptOutDestructive(loggedInAccount?.account_settings)) {
            setIsOptOutConfirmOpen(true);
            return;
          }
          void handleDecision(false);
        }}
        onRetry={retry}
        pending={pending}
        rejectLabel={t('no')}
        retryLabel={t('retry')}
        testId="taste-profile-agreement"
        title={tTasteProfile('title')}
      />
      <ModalTasteProfileConsentOptOut
        isOpen={isOptOutConfirmOpen}
        onCancel={() => {
          setIsOptOutConfirmOpen(false);
        }}
        onConfirm={() => {
          setIsOptOutConfirmOpen(false);
          void handleDecision(false);
        }}
      />
    </>
  );
}
