'use client';

import type React from 'react';

import type { ViewSelectedOption } from '../../../ViewSelector/ViewSelector';
import { CommonChannelListNodes } from '../../CommonChannelListNodes';
import { CommonAlbumListGridNode } from './CommonAlbumGridNode';
import { CommonAlbumListRow } from './CommonAlbumRow';
import type { AlbumListItem } from './types';

type CommonAlbumListNodesProps = {
  items: AlbumListItem[];
  viewSelected: ViewSelectedOption;
};

export const CommonAlbumListNodes: React.FC<CommonAlbumListNodesProps> = ({
  items,
  viewSelected,
}) => (
  <CommonChannelListNodes
    items={items}
    viewSelected={viewSelected}
    Row={CommonAlbumListRow}
    GridNode={CommonAlbumListGridNode}
  />
);
