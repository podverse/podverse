'use client';

import React from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import { CommonItemListItemRow, CommonItemListNodes } from '../../Item/CommonItemListNodes';
import { CommonEpisodeListGridNode } from './CommonEpisodeGridNode';
import { CommonEpisodeListRow } from './CommonEpisodeRow';
import type { EpisodeListNodesProps } from './types';

import styles from '../../../../styles/components/Common/List/ListNodes.module.scss';

type CommonEpisodeListItemRowProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
};

export const CommonEpisodeListItemRow: React.FC<CommonEpisodeListItemRowProps> = ({
  channel,
  item,
  showChannelInfo,
}) => {
  return (
    <CommonItemListItemRow
      channel={channel}
      item={item}
      showChannelInfo={showChannelInfo}
      RegularRow={CommonEpisodeListRow}
    />
  );
};

export const CommonEpisodeListNodes: React.FC<EpisodeListNodesProps> = ({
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
      listClassName={styles.list}
      RegularRow={CommonEpisodeListRow}
      GridNode={CommonEpisodeListGridNode}
    />
  );
};
