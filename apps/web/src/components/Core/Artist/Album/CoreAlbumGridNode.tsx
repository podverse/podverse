'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonAlbumListGridNode } from '../../../Common/Artist/Album/CommonAlbumGridNode';
import { toCoreAlbumListItem } from '../../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CoreAlbumGridNode: React.FC<Props> = ({ channel }) => (
  <CommonAlbumListGridNode item={toCoreAlbumListItem(channel)} />
);
