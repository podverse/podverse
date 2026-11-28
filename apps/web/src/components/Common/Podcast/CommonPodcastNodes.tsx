'use client';

import type React from 'react';

import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';
import { CommonChannelListNodes } from '../CommonChannelListNodes';
import { CommonPodcastListGridNode } from './CommonPodcastGridNode';
import { CommonPodcastListRow } from './CommonPodcastRow';
import type { PodcastListItem } from './types';

type CommonPodcastListNodesProps = {
  items: PodcastListItem[];
  viewSelected: ViewSelectedOption;
};

export const CommonPodcastListNodes: React.FC<CommonPodcastListNodesProps> = ({
  items,
  viewSelected,
}) => (
  <CommonChannelListNodes
    items={items}
    viewSelected={viewSelected}
    Row={CommonPodcastListRow}
    GridNode={CommonPodcastListGridNode}
  />
);
