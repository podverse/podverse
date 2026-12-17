import { useTranslation } from 'react-i18next';

import type { DTOValueForValueAgreement } from '@podverse/helpers';

import type { FormActionsLayout } from '../components/form/FormActions';
import { AgreementChoices } from './AgreementChoices';

type BoostsAgreementBodyProps = {
  acceptLabel?: string;
  actionsLayout?: FormActionsLayout;
  agreement: DTOValueForValueAgreement | null;
  isLoading: boolean;
  errorKey: string | null;
  accordionTestID: string;
  noTestID: string;
  onReject?: () => void;
  onRetry: () => void;
  onDecision: (accepted: boolean) => void;
  rejectLabel?: string;
  yesTestID: string;
};

export function BoostsAgreementBody({
  acceptLabel,
  actionsLayout,
  agreement,
  isLoading,
  errorKey,
  accordionTestID,
  noTestID,
  onReject,
  onRetry,
  onDecision,
  rejectLabel,
  yesTestID,
}: BoostsAgreementBodyProps) {
  const { t } = useTranslation();

  return (
    <AgreementChoices
      acceptLabel={acceptLabel ?? t('boosts_agreement.yes')}
      acceptTestID={yesTestID}
      accordionTestID={accordionTestID}
      accordionTitle={t('boosts_agreement.how_it_works')}
      actionsLayout={actionsLayout}
      dateLabel={null}
      errorKey={errorKey}
      fullMarkdown={agreement?.markdown ?? null}
      isLoading={isLoading}
      onAccept={() => {
        onDecision(true);
      }}
      onReject={() => {
        if (onReject !== undefined) {
          onReject();
          return;
        }
        onDecision(false);
      }}
      onRetry={onRetry}
      rejectLabel={rejectLabel ?? t('boosts_agreement.no')}
      rejectTestID={noTestID}
      version={agreement?.version ?? null}
    />
  );
}
