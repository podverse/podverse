'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonArtistListGridNode } from '../../Common/Artist/CommonArtistGridNode';
import { toCoreArtistListItem } from '../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CoreArtistGridNode: React.FC<Props> = ({ channel }) => (
  <CommonArtistListGridNode item={toCoreArtistListItem(channel)} />
);
