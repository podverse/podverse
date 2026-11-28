'use client';

import type { FC } from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import type { SubscribedItemEntry } from '../../../../utils/subscribed/mergeSubscribedItems';
import { SubscribedEpisodeNodes } from '../../../Subscribed/SubscribedEpisodeNodes';
import type { ViewSelectedOption } from '../../../ViewSelector/ViewSelector';
import { CoreSubscribedItemPage } from '../../CoreSubscribedItemPage';
import { CoreEpisodeNodes } from './CoreEpisodeNodes';

type Props = {
  page: number;
  setPage: (page: number) => void;
  channel: DTOChannel | null;
  items: DTOItem[];
  totalPages: number;
  showSubscribeMessage?: boolean;
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
  entries?: readonly SubscribedItemEntry[];
};

export const CoreEpisodes: FC<Props> = (props) => {
  return (
    <CoreSubscribedItemPage
      {...props}
      SubscribedNodes={SubscribedEpisodeNodes}
      CoreNodes={CoreEpisodeNodes}
    />
  );
};
