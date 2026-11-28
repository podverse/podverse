'use client';

import React from 'react';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsSubscribedMusicType } from '@podverse/helpers-requests';

import { CommonAlbumListNodes } from '../../../Common/Artist/Album/CommonAlbumNodes';
import type { AlbumListItem } from '../../../Common/Artist/Album/types';
import type { ViewSelectedOption } from '../../../ViewSelector/ViewSelector';
import { CoreChannelPageList } from '../../CoreChannelPageList';
import { CoreAlbumNodes } from './CoreAlbumNodes';

type Props = {
  page: number;
  setPage: (page: number) => void;
  channels: DTOChannel[];
  totalPages: number;
  showSubscribeMessage: boolean;
  type: QueryParamsSubscribedMusicType;
  viewSelected: ViewSelectedOption;
  /** When set, these rows replace the channel mapping. */
  items?: AlbumListItem[];
};

export const CoreAlbums: React.FC<Props> = ({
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
      <CoreAlbumNodes channels={channels} viewSelected={viewSelected} />
    ) : (
      <CommonAlbumListNodes items={items} viewSelected={viewSelected} />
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
