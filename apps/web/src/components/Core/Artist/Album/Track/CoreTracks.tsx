'use client';

import type { FC } from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import type { SubscribedItemEntry } from '../../../../../utils/subscribed/mergeSubscribedItems';
import { SubscribedTrackNodes } from '../../../../Subscribed/SubscribedTrackNodes';
import type { ViewSelectedOption } from '../../../../ViewSelector/ViewSelector';
import { CoreSubscribedItemPage } from '../../../CoreSubscribedItemPage';
import { CoreTrackNodes } from './CoreTrackNodes';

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

export const CoreTracks: FC<Props> = (props) => {
  return (
    <CoreSubscribedItemPage
      {...props}
      SubscribedNodes={SubscribedTrackNodes}
      CoreNodes={CoreTrackNodes}
    />
  );
};
