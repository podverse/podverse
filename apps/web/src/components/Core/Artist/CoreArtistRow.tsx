'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonArtistListRow } from '../../Common/Artist/CommonArtistRow';
import { toCoreArtistListItem } from '../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CoreArtistRow: React.FC<Props> = ({ channel }) => (
  <CommonArtistListRow item={toCoreArtistListItem(channel)} />
);
