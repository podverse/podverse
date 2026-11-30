import type { ReactNode } from 'react';

import { MainColumnStack, MainSidebarLayout } from '@podverse/ui';

type MainChipColumnProps = {
  /** Title or summary that stays in the content column, above the chips. */
  above?: ReactNode;
  /** Chip row. It uses the full width of the main area. */
  chips?: ReactNode;
  /**
   * Row results and reading content stay in the content column.
   * Pass false when the results are a grid.
   */
  constrain?: boolean;
  children: ReactNode;
};

export function MainChipColumn({ above, chips, constrain = true, children }: MainChipColumnProps) {
  const hasAbove = above !== undefined && above !== null && above !== false;
  return (
    <MainSidebarLayout>
      {hasAbove ? <MainColumnStack fill={false}>{above}</MainColumnStack> : null}
      {chips}
      <MainColumnStack constrain={constrain}>{children}</MainColumnStack>
    </MainSidebarLayout>
  );
}
