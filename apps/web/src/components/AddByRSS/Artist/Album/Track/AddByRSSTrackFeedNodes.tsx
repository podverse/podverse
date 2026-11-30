'use client';

import React from 'react';

import type { AddByRSSFeedRecord } from '../../../../../utils/addByRSS/types';
import { renderDividedRows } from '../../../../List/renderDividedRows';
import type { ViewSelectedOption } from '../../../../ViewSelector/ViewSelector';
import { AddByRSSTrackFeedRow } from './AddByRSSTrackFeedRow';
import { AddByRSSTrackGridNode } from './AddByRSSTrackGridNode';

import styles from '../../../../../styles/components/Common/List/ListNodes.module.scss';

type AddByRSSTrackFeedNodesProps = {
  feeds: AddByRSSFeedRecord[];
  viewSelected: ViewSelectedOption;
};

export const AddByRSSTrackFeedNodes: React.FC<AddByRSSTrackFeedNodesProps> = ({
  feeds,
  viewSelected,
}) => {
  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.listTracks}>
        {renderDividedRows(
          feeds,
          (feed) => feed.idText,
          (feed) => (
            <AddByRSSTrackFeedRow feed={feed} />
          )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {feeds.map((feed) => (
          <AddByRSSTrackGridNode key={feed.idText} feed={feed} />
        ))}
      </div>
    );
  }

  return null;
};
