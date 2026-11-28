'use client';

import type { SubscribedItemEntry } from '../../utils/subscribed/mergeSubscribedItems';
import { AddByRSSEpisodeGridCard } from '../AddByRSS/Podcast/Episode/AddByRSSEpisodeGridCard';
import { AddByRSSEpisodeRow } from '../AddByRSS/Podcast/Episode/AddByRSSEpisodeRow';
import { CommonEpisodeListGridNode } from '../Common/Podcast/Episode/CommonEpisodeGridNode';
import { CommonEpisodeListItemRow } from '../Common/Podcast/Episode/CommonEpisodeNodes';
import type { ViewSelectedOption } from '../ViewSelector/ViewSelector';
import { SubscribedItemNodes } from './SubscribedItemNodes';

import styles from '../../styles/components/Common/List/ListNodes.module.scss';

type SubscribedEpisodeNodesProps = {
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
};

export function SubscribedEpisodeNodes({
  entries,
  viewSelected,
  showChannelInfo,
}: SubscribedEpisodeNodesProps) {
  return (
    <SubscribedItemNodes
      entries={entries}
      viewSelected={viewSelected}
      showChannelInfo={showChannelInfo}
      listClassName={styles.list}
      ServerRow={CommonEpisodeListItemRow}
      AddByRssRow={AddByRSSEpisodeRow}
      ServerGrid={CommonEpisodeListGridNode}
      AddByRssGrid={AddByRSSEpisodeGridCard}
    />
  );
}
