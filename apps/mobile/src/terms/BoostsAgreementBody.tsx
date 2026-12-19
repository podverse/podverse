import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import {
  isBoostsAgreementAcceptReady,
  splitBoostsAgreementMarkdown,
} from '@podverse/helpers/boostsAgreement';

import { CopyMarkdown } from '../components/content/CopyMarkdown';
import { FormActions } from '../components/form/FormActions';
import { Accordion } from '../components/primitives/Accordion';
import { CheckboxRow } from '../components/primitives/CheckboxMark';
import { LoadingSection } from '../components/state/LoadingSection';
import { RetryableError } from '../components/state/RetryableError';
import { formActionsTopGap, proseDisclosureGap } from '../theme/screenLayout';
import { useTheme } from '../theme/useTheme';

type BoostsAgreementBodyProps = {
  agreement: DTOValueForValueAgreement | null;
  isLoading: boolean;
  errorKey: string | null;
  howItWorksTestID: string;
  termsTestID: string;
  checkboxTestID: string;
  cancelTestID: string;
  acceptTestID: string;
  onCancel: () => void;
  onRetry: () => void;
  onAccept: () => void;
};

export function BoostsAgreementBody({
  agreement,
  isLoading,
  errorKey,
  howItWorksTestID,
  termsTestID,
  checkboxTestID,
  cancelTestID,
  acceptTestID,
  onCancel,
  onRetry,
  onAccept,
}: BoostsAgreementBodyProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const [checkboxChecked, setCheckboxChecked] = useState(false);
  const sections = agreement === null ? null : splitBoostsAgreementMarkdown(agreement.markdown);
  const acceptReady = isBoostsAgreementAcceptReady({ checkboxChecked, sections });
  const splitFailed = agreement !== null && sections === null && !isLoading && errorKey === null;

  const styles = StyleSheet.create({
    actions: {
      marginTop: formActionsTopGap(tokens.spacing),
    },
    body: {
      gap: tokens.spacing.md,
    },
    checkbox: {
      marginTop: formActionsTopGap(tokens.spacing),
    },
    terms: {
      marginTop: proseDisclosureGap(tokens.spacing),
    },
  });

  return (
    <View>
      <View style={styles.body}>
        {isLoading ? <LoadingSection testID="agreement-loading" /> : null}
        {!isLoading && errorKey !== null ? (
          <RetryableError errorKey={errorKey} onRetry={onRetry} testID="agreement-error" />
        ) : null}
        {splitFailed ? (
          <RetryableError
            errorKey="boosts_agreement.load_error"
            onRetry={onRetry}
            testID="agreement-split-error"
          />
        ) : null}
        {sections !== null && !isLoading && errorKey === null ? (
          <>
            <Accordion testID={howItWorksTestID} title={t('boosts_agreement.how_it_works')}>
              <CopyMarkdown markdown={sections.howItWorks} variant="legal" />
            </Accordion>
            <View style={styles.terms}>
              <Accordion testID={termsTestID} title={t('boosts_agreement.terms_and_conditions')}>
                <CopyMarkdown markdown={sections.terms} variant="legal" />
              </Accordion>
            </View>
            <CheckboxRow
              checked={checkboxChecked}
              label={t('boosts_agreement.checkbox_label')}
              onPress={() => {
                setCheckboxChecked((current) => !current);
              }}
              style={styles.checkbox}
              testID={checkboxTestID}
            />
          </>
        ) : null}
      </View>
      <FormActions
        actions={[
          {
            disabled: isLoading,
            label: t('misc.cancel'),
            onPress: onCancel,
            testID: cancelTestID,
            variant: 'secondary',
          },
          {
            disabled: !acceptReady || isLoading || errorKey !== null,
            label: t('boosts_agreement.accept'),
            onPress: onAccept,
            testID: acceptTestID,
          },
        ]}
        layout="row"
        style={styles.actions}
      />
    </View>
  );
}
