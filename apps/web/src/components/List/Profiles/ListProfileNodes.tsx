'use client';

import React from 'react';

import type { DTOAccount } from '@podverse/helpers';

import { renderDividedRows } from '../renderDividedRows';
import { ListProfileRow } from './ListProfileRow';

import styles from '../../../styles/components/Common/List/ListNodes.module.scss';

interface Params {
  accounts: DTOAccount[];
}

export function ListProfileNodes({ accounts }: Params): React.ReactNode {
  return (
    <div key="list" className={styles.listTight}>
      {renderDividedRows(
        accounts,
        (account) => String(account.id),
        (account) => (
          <ListProfileRow account={account} />
        )
      )}
    </div>
  );
}
