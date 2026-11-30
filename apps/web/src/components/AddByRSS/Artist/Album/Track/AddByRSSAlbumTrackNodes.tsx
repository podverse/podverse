'use client';

import React from 'react';

import { MediumEnum } from '@podverse/helpers';

import type {
  AddByRSSItemIndexItem,
  AddByRSSMappedFeed,
} from '../../../../../utils/addByRSS/types';
import { renderDividedRows } from '../../../../List/renderDividedRows';
import type { ViewSelectedOption } from '../../../../ViewSelector/ViewSelector';
import { AddByRSSTrackGridCard } from './AddByRSSTrackGridCard';
import { AddByRSSTrackRow } from './AddByRSSTrackRow';

import styles from '../../../../../styles/components/Common/List/ListNodes.module.scss';

type AddByRSSAlbumTrackNodesProps = {
  channelIdText: string;
  channelTitle: string;
  channelImageUrl?: string;
  items: AddByRSSMappedFeed['items'];
  viewSelected?: ViewSelectedOption;
  itemIdTextMap: Map<string, string>;
  mediumId?: number | null;
};

const getItemIdText = (
  map: Map<string, string>,
  channelIdText: string,
  itemGuid: string
): string => {
  const compositeId = `${channelIdText}-${itemGuid}`;
  return map.get(compositeId) ?? '';
};

export const AddByRSSAlbumTrackNodes: React.FC<AddByRSSAlbumTrackNodesProps> = ({
  channelIdText,
  channelTitle,
  channelImageUrl,
  items,
  viewSelected = 'rows',
  itemIdTextMap,
  mediumId = MediumEnum.Music,
}) => {
  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.list}>
        {renderDividedRows(
          items,
          (bundle, idx) => bundle.item?.guid ?? `${channelIdText}-${idx}`,
          (bundle, idx) => {
            const itemGuid = bundle.item?.guid ?? `${channelIdText}-${idx}`;
            const itemIdText = getItemIdText(itemIdTextMap, channelIdText, itemGuid);
            const pubDateMs = bundle.item?.pub_date ? new Date(bundle.item.pub_date).getTime() : 0;
            const indexItem: AddByRSSItemIndexItem = {
              id: `${channelIdText}-${itemGuid}`,
              idText: itemIdText,
              itemGuid,
              channelIdText,
              channelTitle,
              channelImageUrl,
              mediumId: mediumId ?? MediumEnum.Music,
              bundle,
              pubDateMs,
            };
            return (
              <AddByRSSTrackRow
                itemIdText={itemIdText}
                channelTitle={channelTitle}
                channelImageUrl={channelImageUrl}
                bundle={bundle}
                indexItem={indexItem}
                showChannelInfo={false}
              />
            );
          }
        )}
      </div>
    );
  }
  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {items.map((bundle, idx) => {
          const itemGuid = bundle.item?.guid ?? `${channelIdText}-${idx}`;
          const itemIdText = getItemIdText(itemIdTextMap, channelIdText, itemGuid);
          return (
            <AddByRSSTrackGridCard
              key={bundle.item?.guid ?? idx}
              item={{
                id: `${channelIdText}-${itemGuid}`,
                idText: itemIdText,
                itemGuid,
                channelIdText,
                channelTitle,
                channelImageUrl,
                mediumId: null,
                bundle,
                pubDateMs: bundle.item?.pub_date ? new Date(bundle.item.pub_date).getTime() : 0,
              }}
              showChannelInfo={false}
            />
          );
        })}
      </div>
    );
  }
  return null;
};
