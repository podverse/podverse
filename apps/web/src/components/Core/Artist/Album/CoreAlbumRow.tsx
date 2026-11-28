'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonAlbumListRow } from '../../../Common/Artist/Album/CommonAlbumRow';
import { toCoreAlbumListItem } from '../../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CoreAlbumRow: React.FC<Props> = ({ channel }) => (
  <CommonAlbumListRow item={toCoreAlbumListItem(channel)} />
);
