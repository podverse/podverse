'use client';

import React from 'react';

import type { CategoryMappingKeys, ChannelUnseenBadge, DTOChannel } from '@podverse/helpers';
import type { QueryParamsSubscribedType } from '@podverse/helpers-requests';

import { CommonPodcastListNodes } from '../../Common/Podcast/CommonPodcastNodes';
import type { PodcastListItem } from '../../Common/Podcast/types';
import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';
import { CoreChannelPageList } from '../CoreChannelPageList';
import { CorePodcastNodes } from './CorePodcastNodes';

type Props = {
  page: number;
  setPage: (page: number) => void;
  channels: DTOChannel[];
  totalPages: number;
  showSubscribeMessage: boolean;
  type: QueryParamsSubscribedType;
  category: CategoryMappingKeys | null;
  viewSelected: ViewSelectedOption;
  /** When set, these rows replace the channel mapping. */
  items?: PodcastListItem[];
  /** Keyed by channel id_text. Empty unless this is the subscribed list for a signed-in account. */
  unseenBadges?: ReadonlyMap<string, ChannelUnseenBadge>;
};

export const CorePodcasts: React.FC<Props> = ({
  page,
  setPage,
  channels,
  totalPages,
  showSubscribeMessage,
  unseenBadges,
  viewSelected,
  items,
}) => {
  const scrollTarget = items ?? channels;

  const listNodes =
    items === undefined ? (
      <CorePodcastNodes
        channels={channels}
        unseenBadges={unseenBadges}
        viewSelected={viewSelected}
      />
    ) : (
      <CommonPodcastListNodes items={items} viewSelected={viewSelected} />
    );

  return (
    <CoreChannelPageList
      listNodes={listNodes}
      page={page}
      scrollTarget={scrollTarget}
      setPage={setPage}
      showSubscribeMessage={showSubscribeMessage}
      totalPages={totalPages}
    />
  );
};
