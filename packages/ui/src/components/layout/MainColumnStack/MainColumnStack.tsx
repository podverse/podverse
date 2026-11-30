import classNames from 'classnames';
import type { ReactNode } from 'react';

import styles from './MainColumnStack.module.scss';

export type MainColumnStackProps = {
  children: ReactNode;
  /**
   * When false, the stack uses the full width of the main area.
   * Grid results pass false. Row lists and reading columns pass true.
   */
  constrain?: boolean;
  /**
   * When false, the stack is only as tall as its content.
   * A block above a chip row uses false so the results stack can fill the page.
   */
  fill?: boolean;
};

export function MainColumnStack({ children, constrain = true, fill = true }: MainColumnStackProps) {
  return (
    <div
      className={classNames(
        constrain ? styles.mainColumnStack : styles.mainColumnStackFull,
        !fill && styles.mainColumnStackHug
      )}
      data-testid={constrain && fill ? 'main-column' : undefined}
    >
      {children}
    </div>
  );
}
