'use client';

import React from 'react';

import type { DTOItem } from '@podverse/helpers';

import type { ViewSelectedOption } from '../../../../ViewSelector/ViewSelector';
import { ListLiveItemRow } from '../../../LiveItem/ListLiveItemRow';
import { renderDividedRows } from '../../../renderDividedRows';
import { ListTrackGridNode } from './ListTrackGridNode';
import { ListTrackRow } from './ListTrackRow';

import styles from '../../../../../styles/components/Common/List/ListNodes.module.scss';

interface Params {
  itemsAdded: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
}

export function ListTrackRemoteItemNodes({
  itemsAdded,
  viewSelected,
  showChannelInfo,
}: Params): React.ReactNode {
  const itemsWithChannels = itemsAdded.filter(
    (item): item is DTOItem & { channel: NonNullable<DTOItem['channel']> } =>
      item.channel !== null && item.channel !== undefined
  );

  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.listTracks}>
        {renderDividedRows(
          itemsWithChannels,
          (item) => String(item.id),
          (item) =>
            item.live_item ? (
              <ListLiveItemRow
                channel={item.channel}
                item={item}
                live_item={item.live_item}
                showChannelInfo={showChannelInfo}
                showLiveItemStatus
              />
            ) : (
              <ListTrackRow
                channel={item.channel}
                item={item}
                showChannelInfo={showChannelInfo}
                playlist_id_text={null}
              />
            )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {itemsWithChannels.map((itemAdded) => (
          <ListTrackGridNode
            key={itemAdded.id}
            channel={itemAdded.channel}
            item={itemAdded}
            showChannelInfo={showChannelInfo}
          />
        ))}
      </div>
    );
  }

  return null;
}
