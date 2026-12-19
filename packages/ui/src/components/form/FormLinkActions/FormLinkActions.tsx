import type { ReactNode } from 'react';

import styles from './FormLinkActions.module.scss';

export type FormLinkActionsProps = {
  children: ReactNode;
};

/**
 * Secondary text links under a form footer. Defaults to a left-aligned row with space
 * between the links. Cancel and Submit stay in Modal.Actions or FormPrimaryActions.
 */
export function FormLinkActions({ children }: FormLinkActionsProps) {
  return <div className={styles.links}>{children}</div>;
}
