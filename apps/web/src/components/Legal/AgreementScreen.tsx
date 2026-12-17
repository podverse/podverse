'use client';

import type { ReactNode } from 'react';

import {
  Accordion,
  Button,
  CenterContainer,
  FormPrimaryActions,
  TextCheckboxes,
} from '@podverse/ui';

import { WebLoadingSpinnerOverlay } from '../LoadingSpinner/WebLoadingSpinnerOverlay';
import { CopyMarkdown } from '../Markdown/CopyMarkdown';

import styles from './AgreementScreen.module.scss';

export type AgreementScreenProps = {
  title: string;
  dateLabel: string | null;
  introMarkdown: string | null;
  fullMarkdown: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  retryLabel: string;
  onRetry: () => void;
  acceptLabel: string;
  rejectLabel: string;
  onAccept: () => void;
  onReject: () => void;
  /** Side by side at every width. Omitted actions use the form row, which stacks when narrow. */
  actionsLayout?: 'row';
  acceptTestId?: string;
  rejectTestId?: string;
  pending: boolean;
  acceptDisabled: boolean;
  checkboxLabel?: string;
  checkboxChecked?: boolean;
  onCheckboxChange?: (checked: boolean) => void;
  accordionTitle: string;
  testId: string;
};

export function AgreementScreen({
  title,
  dateLabel,
  introMarkdown,
  fullMarkdown,
  isLoading,
  errorMessage,
  retryLabel,
  onRetry,
  acceptLabel,
  rejectLabel,
  onAccept,
  onReject,
  actionsLayout,
  acceptTestId,
  rejectTestId,
  pending,
  acceptDisabled,
  checkboxLabel,
  checkboxChecked = false,
  onCheckboxChange,
  accordionTitle,
  testId,
}: AgreementScreenProps) {
  const showCopy = introMarkdown !== null && errorMessage === null;
  const showAccordion = showCopy && fullMarkdown !== null;
  const accordionHeader =
    dateLabel === null ? (
      accordionTitle
    ) : (
      <span className={styles.accordionHeading}>
        <span>{accordionTitle}</span>
        <span className={styles.date}>{dateLabel}</span>
      </span>
    );
  let checkbox: ReactNode = null;
  if (checkboxLabel !== undefined && onCheckboxChange !== undefined) {
    checkbox = (
      <TextCheckboxes
        name={`${testId}-read`}
        onChange={(selectedValues) => {
          onCheckboxChange(selectedValues.includes('agreed'));
        }}
        options={[{ label: checkboxLabel, value: 'agreed' }]}
        selectedValues={checkboxChecked ? ['agreed'] : []}
      />
    );
  }

  return (
    <CenterContainer
      aria-label={title}
      as="main"
      className={styles.screen}
      data-testid={testId}
      surface="primary"
    >
      {isLoading ? (
        <WebLoadingSpinnerOverlay isLoading />
      ) : (
        <div className={styles.panel}>
          <h1 className={styles.title}>{title}</h1>
          {showCopy && introMarkdown !== null ? (
            <div className={styles.intro}>
              <CopyMarkdown markdown={introMarkdown} />
            </div>
          ) : null}
          {errorMessage !== null ? (
            <div className={styles.error}>
              <p>{errorMessage}</p>
              <Button onClick={onRetry} type="button" variant="secondary">
                {retryLabel}
              </Button>
            </div>
          ) : null}
          {showAccordion && fullMarkdown !== null ? (
            <Accordion header={accordionHeader}>
              <CopyMarkdown markdown={fullMarkdown} />
            </Accordion>
          ) : null}
          {!showAccordion && dateLabel !== null ? <p className={styles.date}>{dateLabel}</p> : null}
          {checkbox}
          {actionsLayout === 'row' ? (
            <div className={styles.actionsRow}>
              <Button
                block
                disabled={pending}
                onClick={onReject}
                testId={rejectTestId}
                type="button"
                variant="secondary"
              >
                {rejectLabel}
              </Button>
              <Button
                block
                disabled={acceptDisabled || pending}
                onClick={onAccept}
                testId={acceptTestId}
                type="button"
                variant="primary"
              >
                {acceptLabel}
              </Button>
            </div>
          ) : (
            <FormPrimaryActions>
              <Button disabled={pending} onClick={onReject} type="button" variant="secondary">
                {rejectLabel}
              </Button>
              <Button
                disabled={acceptDisabled || pending}
                onClick={onAccept}
                type="button"
                variant="primary"
              >
                {acceptLabel}
              </Button>
            </FormPrimaryActions>
          )}
        </div>
      )}
    </CenterContainer>
  );
}
