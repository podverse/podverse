'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';

import { CommonPodcastListRow } from '../../Common/Podcast/CommonPodcastRow';
import { toCorePodcastListItem } from '../coreChannelListItem';

interface Props {
  channel: DTOChannel;
}

export const CorePodcastRow: React.FC<Props> = ({ channel }) => (
  <CommonPodcastListRow item={toCorePodcastListItem(channel)} />
);
