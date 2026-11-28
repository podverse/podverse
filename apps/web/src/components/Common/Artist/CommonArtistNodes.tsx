'use client';

import type React from 'react';

import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';
import { CommonChannelListNodes } from '../CommonChannelListNodes';
import { CommonArtistListGridNode } from './CommonArtistGridNode';
import { CommonArtistListRow } from './CommonArtistRow';
import type { ArtistListItem } from './types';

type CommonArtistListNodesProps = {
  items: ArtistListItem[];
  viewSelected: ViewSelectedOption;
};

export const CommonArtistListNodes: React.FC<CommonArtistListNodesProps> = ({
  items,
  viewSelected,
}) => (
  <CommonChannelListNodes
    items={items}
    viewSelected={viewSelected}
    Row={CommonArtistListRow}
    GridNode={CommonArtistListGridNode}
  />
);
