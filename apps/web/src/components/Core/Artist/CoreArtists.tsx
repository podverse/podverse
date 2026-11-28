'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsSubscribedMusicType } from '@podverse/helpers-requests';

import { CommonArtistListNodes } from '../../Common/Artist/CommonArtistNodes';
import type { ArtistListItem } from '../../Common/Artist/types';
import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';
import { CoreChannelPageList } from '../CoreChannelPageList';
import { CoreArtistNodes } from './CoreArtistNodes';

type Props = {
  page: number;
  setPage: (page: number) => void;
  channels: DTOChannel[];
  totalPages: number;
  showSubscribeMessage: boolean;
  type: QueryParamsSubscribedMusicType;
  viewSelected: ViewSelectedOption;
  /** When set, these rows replace the channel mapping. */
  items?: ArtistListItem[];
};

export const CoreArtists: React.FC<Props> = ({
  page,
  setPage,
  channels,
  totalPages,
  showSubscribeMessage,
  viewSelected,
  items,
}) => {
  const scrollTarget = items ?? channels;

  const listNodes =
    items === undefined ? (
      <CoreArtistNodes channels={channels} viewSelected={viewSelected} />
    ) : (
      <CommonArtistListNodes items={items} viewSelected={viewSelected} />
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
