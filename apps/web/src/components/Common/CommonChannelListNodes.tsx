'use client';

import React from 'react';

import { renderDividedRows } from '../List/renderDividedRows';
import type { ViewSelectedOption } from '../ViewSelector/ViewSelector';

import styles from '../../styles/components/Common/List/ListNodes.module.scss';

export function CommonChannelListNodes<T extends { id: string }>({
  items,
  viewSelected,
  Row,
  GridNode,
}: {
  items: T[];
  viewSelected: ViewSelectedOption;
  Row: React.ComponentType<{ item: T }>;
  GridNode: React.ComponentType<{ item: T }>;
}): React.ReactElement | null {
  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.listTight}>
        {renderDividedRows(
          items,
          (item) => item.id,
          (item) => (
            <Row item={item} />
          )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid} data-testid="result-grid">
        {items.map((item) => (
          <GridNode key={item.id} item={item} />
        ))}
      </div>
    );
  }

  return null;
}
