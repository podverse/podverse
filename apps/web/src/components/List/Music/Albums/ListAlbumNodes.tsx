'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import type { ViewSelectedOption } from '../../../ViewSelector/ViewSelector';
import { renderDividedRows } from '../../renderDividedRows';
import { ListAlbumGridNode } from './ListAlbumGridNode';
import { ListAlbumRow } from './ListAlbumRow';

import styles from '../../../../styles/components/Common/List/ListNodes.module.scss';

interface Params {
  channels: DTOChannel[];
  viewSelected: ViewSelectedOption;
}

export function ListAlbumNodes({ channels, viewSelected }: Params): React.ReactNode {
  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.listTight}>
        {renderDividedRows(
          channels,
          (channel) => String(channel.id),
          (channel) => (
            <ListAlbumRow channel={channel} />
          )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {channels.map((channel) => (
          <ListAlbumGridNode key={channel.id} channel={channel} />
        ))}
      </div>
    );
  }

  return null;
}
