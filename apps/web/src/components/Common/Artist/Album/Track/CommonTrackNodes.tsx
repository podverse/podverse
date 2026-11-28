'use client';

import React from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import type { ViewSelectedOption } from '../../../../ViewSelector/ViewSelector';
import { CommonItemListItemRow, CommonItemListNodes } from '../../../Item/CommonItemListNodes';
import { CommonTrackListGridNode } from './CommonTrackGridNode';
import { CommonTrackListRow } from './CommonTrackListRow';

import styles from '../../../../../styles/components/Common/List/ListNodes.module.scss';

type CommonTrackListItemRowProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
};

export const CommonTrackListItemRow: React.FC<CommonTrackListItemRowProps> = ({
  channel,
  item,
  showChannelInfo,
}) => {
  return (
    <CommonItemListItemRow
      channel={channel}
      item={item}
      showChannelInfo={showChannelInfo}
      RegularRow={CommonTrackListRow}
    />
  );
};

type CommonTrackListNodesProps = {
  channel: DTOChannel | null;
  items: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
};

export const CommonTrackListNodes: React.FC<CommonTrackListNodesProps> = ({
  channel,
  items,
  viewSelected,
  showChannelInfo,
}) => {
  return (
    <CommonItemListNodes
      channel={channel}
      items={items}
      viewSelected={viewSelected}
      showChannelInfo={showChannelInfo}
      listClassName={styles.listTracks}
      RegularRow={CommonTrackListRow}
      GridNode={CommonTrackListGridNode}
    />
  );
};
