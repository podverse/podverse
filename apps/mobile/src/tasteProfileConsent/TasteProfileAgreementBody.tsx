import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { DTOTasteProfileAgreement } from '@podverse/helpers';

import { AgreementChoices } from '../terms/AgreementChoices';

type TasteProfileAgreementBodyProps = {
  agreement: DTOTasteProfileAgreement | null;
  checkboxTestID: string;
  isLoading: boolean;
  errorKey: string | null;
  accordionTestID: string;
  noTestID: string;
  onRetry: () => void;
  onDecision: (accepted: boolean) => void;
  yesTestID: string;
};

export function TasteProfileAgreementBody({
  agreement,
  checkboxTestID,
  isLoading,
  errorKey,
  accordionTestID,
  noTestID,
  onRetry,
  onDecision,
  yesTestID,
}: TasteProfileAgreementBodyProps) {
  const { t } = useTranslation();
  const [checkboxChecked, setCheckboxChecked] = useState(false);

  return (
    <AgreementChoices
      acceptLabel={t('taste_profile_consent.yes')}
      acceptTestID={yesTestID}
      accordionTestID={accordionTestID}
      accordionTitle={t('taste_profile_consent.how_it_works')}
      checkboxChecked={checkboxChecked}
      checkboxLabel={t('taste_profile_consent.checkbox_label')}
      checkboxTestID={checkboxTestID}
      dateLabel={
        agreement === null
          ? null
          : t('terms_acceptance.agreement_date', { agreement_date: agreement.version })
      }
      errorKey={errorKey}
      fullMarkdown={agreement?.markdown ?? null}
      isLoading={isLoading}
      onAccept={() => {
        onDecision(true);
      }}
      onCheckboxChange={setCheckboxChecked}
      onReject={() => {
        onDecision(false);
      }}
      onRetry={onRetry}
      rejectLabel={t('taste_profile_consent.no')}
      rejectTestID={noTestID}
      requireCheckbox
      version={agreement?.version ?? null}
    />
  );
}
