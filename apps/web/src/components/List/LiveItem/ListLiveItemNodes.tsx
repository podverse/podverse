'use client';

import React from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';
import { renderDividedRows } from '../renderDividedRows';
import { ListLiveItemGridNode } from './ListLiveItemGridNode';
import { ListLiveItemRow } from './ListLiveItemRow';

import styles from '../../../styles/components/Common/List/ListNodes.module.scss';

interface Params {
  items: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
  showLiveItemStatus?: boolean;
}

export function ListLiveItemNodes({
  items,
  viewSelected,
  showChannelInfo,
  showLiveItemStatus,
}: Params): React.ReactNode {
  const filteredItems = items.filter(
    (item): item is DTOItem & { channel: DTOChannel } => !!item.channel
  );
  const rowItems = filteredItems.filter(
    (
      item
    ): item is DTOItem & { channel: DTOChannel; live_item: NonNullable<DTOItem['live_item']> } =>
      item.live_item !== undefined && item.live_item !== null
  );

  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.list}>
        {renderDividedRows(
          rowItems,
          (item) => String(item.id),
          (item) => (
            <ListLiveItemRow
              channel={item.channel}
              item={item}
              live_item={item.live_item}
              showChannelInfo={showChannelInfo}
              showLiveItemStatus={showLiveItemStatus}
            />
          )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {filteredItems.map((item) => {
          const rowChannel = item.channel;
          return (
            item.live_item && (
              <ListLiveItemGridNode
                key={item.id}
                channel={rowChannel}
                item={item}
                live_item={item.live_item}
                showChannelInfo={showChannelInfo}
              />
            )
          );
        })}
      </div>
    );
  }

  return null;
}
