import type { ReactNode } from 'react';
import { Fragment } from 'react';

import { Divider } from '@podverse/ui';

/**
 * Row lists draw the shared divider above the first row and between rows.
 * The last row has no divider under it. An empty list draws no divider.
 */
export function renderDividedRows<T>(
  items: readonly T[],
  getKey: (item: T, index: number) => string,
  renderRow: (item: T, index: number) => ReactNode
): ReactNode {
  if (items.length === 0) {
    return null;
  }

  return (
    <>
      <Divider />
      {items.map((item, index) => (
        <Fragment key={getKey(item, index)}>
          {renderRow(item, index)}
          {index < items.length - 1 ? <Divider /> : null}
        </Fragment>
      ))}
    </>
  );
}
