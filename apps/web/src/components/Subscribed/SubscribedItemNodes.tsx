'use client';

import React from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { Divider } from '@podverse/ui';

import type { AddByRSSListContextState } from '../../contexts/AddByRSSListContext';
import type { AddByRSSItemIndexItem } from '../../utils/addByRSS/types';
import type { SubscribedItemEntry } from '../../utils/subscribed/mergeSubscribedItems';
import type { ViewSelectedOption } from '../ViewSelector/ViewSelector';

import styles from '../../styles/components/Common/List/ListNodes.module.scss';

export type SubscribedItemNodesProps = {
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
  listClassName: string | undefined;
  ServerRow: React.ComponentType<{
    channel: DTOChannel;
    item: DTOItem;
    showChannelInfo?: boolean;
  }>;
  AddByRssRow: React.ComponentType<{
    itemIdText: string;
    channelTitle: string;
    channelImageUrl?: string;
    bundle: AddByRSSItemIndexItem['bundle'];
    indexItem: AddByRSSItemIndexItem;
    listContext: AddByRSSListContextState;
    showChannelInfo?: boolean;
  }>;
  ServerGrid: React.ComponentType<{
    channel: DTOChannel;
    item: DTOItem;
    showChannelInfo?: boolean;
  }>;
  AddByRssGrid: React.ComponentType<{
    item: AddByRSSItemIndexItem;
    showChannelInfo?: boolean;
  }>;
};

type VisibleSubscribedItemEntry =
  | { source: 'server'; item: DTOItem & { channel: DTOChannel } }
  | { source: 'add-by-rss'; item: AddByRSSItemIndexItem };

const isVisibleEntry = (entry: SubscribedItemEntry): entry is VisibleSubscribedItemEntry => {
  if (entry.source === 'add-by-rss') {
    return true;
  }
  return entry.item.channel !== undefined && entry.item.channel !== null;
};

export function SubscribedItemNodes({
  entries,
  viewSelected,
  showChannelInfo,
  listClassName,
  ServerRow,
  AddByRssRow,
  ServerGrid,
  AddByRssGrid,
}: SubscribedItemNodesProps) {
  const addByRSSItems = entries.flatMap((entry) =>
    entry.source === 'add-by-rss' ? [entry.item] : []
  );
  const itemIdTexts = addByRSSItems.map((item) => item.idText);
  const feedIdText = addByRSSItems[0]?.channelIdText ?? '';
  const addByRSSIndexById = new Map(addByRSSItems.map((item, index) => [item.id, index]));
  const visibleEntries = entries.filter(isVisibleEntry);

  if (viewSelected === 'rows') {
    return (
      <div key="list" className={listClassName}>
        {visibleEntries.map((entry, idx) => (
          <React.Fragment key={entry.item.id}>
            {entry.source === 'server' ? (
              <ServerRow
                channel={entry.item.channel}
                item={entry.item}
                showChannelInfo={showChannelInfo}
              />
            ) : (
              <AddByRssRow
                itemIdText={entry.item.idText}
                channelTitle={entry.item.channelTitle}
                channelImageUrl={entry.item.channelImageUrl}
                bundle={entry.item.bundle}
                indexItem={entry.item}
                listContext={{
                  feedIdText,
                  itemIdTexts,
                  currentIndex: addByRSSIndexById.get(entry.item.id) ?? 0,
                  sortOrder: 'recent',
                }}
                showChannelInfo={showChannelInfo}
              />
            )}
            {idx < visibleEntries.length - 1 && <Divider />}
          </React.Fragment>
        ))}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {visibleEntries.map((entry) =>
          entry.source === 'server' ? (
            <ServerGrid
              key={entry.item.id}
              channel={entry.item.channel}
              item={entry.item}
              showChannelInfo={showChannelInfo}
            />
          ) : (
            <AddByRssGrid key={entry.item.id} item={entry.item} showChannelInfo={showChannelInfo} />
          )
        )}
      </div>
    );
  }

  return null;
}
