'use client';

import React from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { Divider } from '@podverse/ui';

import { ListLiveItemRow } from '../../List/LiveItem/ListLiveItemRow';
import type { ViewSelectedOption } from '../../ViewSelector/ViewSelector';

import styles from '../../../styles/components/Common/List/ListNodes.module.scss';

type CommonItemListRegularRowProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
  playlist_id_text: null;
};

type CommonItemListGridNodeProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
};

type CommonItemListItemRowProps = {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
  RegularRow: React.ComponentType<CommonItemListRegularRowProps>;
};

type CommonItemListNodesProps = {
  channel: DTOChannel | null;
  items: DTOItem[];
  viewSelected: ViewSelectedOption;
  showChannelInfo?: boolean;
  listClassName: string | undefined;
  RegularRow: React.ComponentType<CommonItemListRegularRowProps>;
  GridNode: React.ComponentType<CommonItemListGridNodeProps>;
};

export const CommonItemListItemRow: React.FC<CommonItemListItemRowProps> = ({
  channel,
  item,
  showChannelInfo,
  RegularRow,
}) => {
  if (item.live_item) {
    return (
      <ListLiveItemRow
        channel={channel}
        item={item}
        live_item={item.live_item}
        showChannelInfo={showChannelInfo}
        showLiveItemStatus
      />
    );
  }

  return (
    <RegularRow
      channel={channel}
      item={item}
      showChannelInfo={showChannelInfo}
      playlist_id_text={null}
    />
  );
};

export const CommonItemListNodes: React.FC<CommonItemListNodesProps> = ({
  channel,
  items,
  viewSelected,
  showChannelInfo,
  listClassName,
  RegularRow,
  GridNode,
}) => {
  const filteredItems = items.filter((item): item is DTOItem & { channel: DTOChannel } =>
    channel ? true : !!item.channel
  );

  if (viewSelected === 'rows') {
    return (
      <div key="list" className={listClassName}>
        {filteredItems.map((item, idx) => {
          const rowChannel = channel || item.channel;
          return (
            <React.Fragment key={item.id}>
              <CommonItemListItemRow
                channel={rowChannel}
                item={item}
                showChannelInfo={showChannelInfo}
                RegularRow={RegularRow}
              />
              {idx < items.length - 1 && <Divider />}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  if (viewSelected === 'grid') {
    return (
      <div key="grid" className={styles.grid}>
        {filteredItems.map((item) => {
          const rowChannel = channel || item.channel;
          return (
            <GridNode
              key={item.id}
              channel={rowChannel}
              item={item}
              showChannelInfo={showChannelInfo}
            />
          );
        })}
      </div>
    );
  }

  return null;
};
