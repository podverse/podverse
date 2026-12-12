'use client';

import classNames from 'classnames';
import type { ReactNode, SyntheticEvent } from 'react';
import { FaChevronRight } from 'react-icons/fa6';

import styles from './CaretDisclosure.module.scss';

export type CaretDisclosureProps = {
  children: ReactNode;
  /** The existing heading. This control does not set its type, size, or color. */
  header: ReactNode;
  onToggle: (open: boolean) => void;
  open: boolean;
  summaryClassName?: string;
  testId?: string;
};

/** A disclosure whose only chrome is a caret before the caller's heading. */
export function CaretDisclosure({
  children,
  header,
  onToggle,
  open,
  summaryClassName,
  testId,
}: CaretDisclosureProps) {
  return (
    <details
      className={styles.details}
      data-testid={testId}
      onToggle={(event: SyntheticEvent<HTMLDetailsElement>) => {
        const next = event.currentTarget.open;
        if (next !== open) {
          onToggle(next);
        }
      }}
      open={open}
    >
      <summary className={classNames(styles.summary, summaryClassName)}>
        <span aria-hidden="true" className={styles.caret}>
          <FaChevronRight />
        </span>
        {header}
      </summary>
      {children}
    </details>
  );
}
