'use client';

import type { SubscribedItemEntry } from '../../utils/subscribed/mergeSubscribedItems';
import { AddByRSSTrackGridCard } from '../AddByRSS/Artist/Album/Track/AddByRSSTrackGridCard';
import { AddByRSSTrackRow } from '../AddByRSS/Artist/Album/Track/AddByRSSTrackRow';
import { CommonTrackListGridNode } from '../Common/Artist/Album/Track/CommonTrackGridNode';
import { CommonTrackListItemRow } from '../Common/Artist/Album/Track/CommonTrackNodes';
import type { ViewSelectedOption } from '../ViewSelector/ViewSelector';
import { SubscribedItemNodes } from './SubscribedItemNodes';

import styles from '../../styles/components/Common/List/ListNodes.module.scss';

type SubscribedTrackNodesProps = {
  entries: readonly SubscribedItemEntry[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
};

export function SubscribedTrackNodes({
  entries,
  viewSelected,
  showChannelInfo,
}: SubscribedTrackNodesProps) {
  return (
    <SubscribedItemNodes
      entries={entries}
      viewSelected={viewSelected}
      showChannelInfo={showChannelInfo}
      listClassName={styles.listTracks}
      ServerRow={CommonTrackListItemRow}
      AddByRssRow={AddByRSSTrackRow}
      ServerGrid={CommonTrackListGridNode}
      AddByRssGrid={AddByRSSTrackGridCard}
    />
  );
}
