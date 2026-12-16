import { useTranslation } from 'react-i18next';

import type { DTOValueForValueAgreement } from '@podverse/helpers';

import { AgreementChoices } from './AgreementChoices';

type ValueForValueAgreementBodyProps = {
  agreement: DTOValueForValueAgreement | null;
  isLoading: boolean;
  errorKey: string | null;
  accordionTestID: string;
  noTestID: string;
  onRetry: () => void;
  onDecision: (accepted: boolean) => void;
  yesTestID: string;
};

export function ValueForValueAgreementBody({
  agreement,
  isLoading,
  errorKey,
  accordionTestID,
  noTestID,
  onRetry,
  onDecision,
  yesTestID,
}: ValueForValueAgreementBodyProps) {
  const { t } = useTranslation();

  return (
    <AgreementChoices
      acceptLabel={t('value_for_value_agreement.yes')}
      acceptTestID={yesTestID}
      accordionTestID={accordionTestID}
      accordionTitle={t('value_for_value_agreement.how_it_works')}
      dateLabel={null}
      errorKey={errorKey}
      fullMarkdown={agreement?.markdown ?? null}
      isLoading={isLoading}
      onAccept={() => {
        onDecision(true);
      }}
      onReject={() => {
        onDecision(false);
      }}
      onRetry={onRetry}
      rejectLabel={t('value_for_value_agreement.no')}
      rejectTestID={noTestID}
      version={agreement?.version ?? null}
    />
  );
}
