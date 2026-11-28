'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonPodcastListGridNode } from '../../Common/Podcast/CommonPodcastGridNode';
import { toCorePodcastListItem } from '../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CorePodcastGridNode: React.FC<Props> = ({ channel }) => (
  <CommonPodcastListGridNode item={toCorePodcastListItem(channel)} />
);
