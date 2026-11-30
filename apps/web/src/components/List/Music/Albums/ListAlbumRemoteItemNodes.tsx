'use client';

import React from 'react';

import type { DTOChannel, DTORemoteChannelStub } from '@podverse/helpers';

import { remoteChannelStubRowKey } from '../../../Content/remoteItemStubRow';
import type { ViewSelectedOption } from '../../../ViewSelector/ViewSelector';
import { renderDividedRows } from '../../renderDividedRows';
import { ListAlbumGridNode } from './ListAlbumGridNode';
import { ListAlbumGridNodeUnadded } from './ListAlbumGridNodeUnadded';
import { ListAlbumRow } from './ListAlbumRow';
import { ListAlbumRowRemoteItemUnadded } from './ListAlbumRowRemoteItemUnadded';

import styles from '../../../../styles/components/Common/List/ListNodes.module.scss';

interface Params {
  channelsAdded: DTOChannel[];
  channelsUnadded: DTORemoteChannelStub[];
  viewSelected: ViewSelectedOption;
}

export function ListAlbumRemoteItemNodes({
  channelsAdded,
  channelsUnadded,
  viewSelected,
}: Params): React.ReactNode {
  if (viewSelected === 'rows') {
    return (
      <div key="list" className={styles.listTight}>
        {renderDividedRows(
          channelsAdded,
          (channel) => String(channel.id),
          (channel) => (
            <ListAlbumRow channel={channel} />
          )
        )}
        {renderDividedRows(
          channelsUnadded,
          (channel) => remoteChannelStubRowKey(channel),
          (channel) => (
            <ListAlbumRowRemoteItemUnadded channelUnadded={channel} />
          )
        )}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {channelsAdded.map((channelAdded) => (
          <ListAlbumGridNode key={channelAdded.id} channel={channelAdded} />
        ))}
        {channelsUnadded.map((channelUnadded) => (
          <ListAlbumGridNodeUnadded
            key={remoteChannelStubRowKey(channelUnadded)}
            channelUnadded={channelUnadded}
          />
        ))}
      </div>
    );
  }

  return null;
}
