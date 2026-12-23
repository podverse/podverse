'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import {
  FaCircleDollarToSlot,
  FaCommentDollar,
  FaGlobe,
  FaRss,
  FaShareNodes,
} from 'react-icons/fa6';

import type {
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
} from '@podverse/helpers';
import { resolveFundingLinks } from '@podverse/helpers';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { useDirectoryRemoved } from '../../../contexts/DirectoryRemoved';
import { useModals } from '../../../contexts/Modals';
import { IconButton } from './IconButton';
import { NotificationIconButton } from './NotificationIconButton';
import { SubscribeButton } from './SubscribeButton';

import styles from '../../../styles/components/Common/Media/Header/HeaderButtons.module.scss';

type ShareArgs = {
  item?: DTOItem | null;
  clip?: DTOClip | null;
  item_chapter?: DTOItemChapter | null;
  item_soundbite?: DTOItemSoundbite | null;
};

type HeaderButtonsProps = {
  channel: DTOChannel;
  shareArgs?: ShareArgs;
  kind: 'podcast' | 'artist' | 'album' | 'playlist';
  artistAlbums?: readonly DTOChannel[];
};

export const HeaderButtons: React.FC<HeaderButtonsProps> = ({
  channel,
  shareArgs = {},
  kind,
  artistAlbums,
}) => {
  const tFeatures = useTranslations('features');
  const tInfo = useTranslations('info');
  const tValue = useTranslations('value');

  const { setModalShare, setModalFunding, setModalBoost } = useModals();
  const directoryRemoved = useDirectoryRemoved();

  const { item = null, clip = null, item_chapter = null, item_soundbite = null } = shareArgs;
  const itemFundings = item?.item_fundings ?? [];
  const channelFundings = channel.channel_fundings ?? [];
  const fundingLinks = resolveFundingLinks({ channelFundings, itemFundings });
  const itemValuesReady = item === null || item === undefined || Array.isArray(item.item_values);
  const channelValuesReady = Array.isArray(channel.channel_values);
  const { canShowBoostAction: eligibleFromValues } = getBoostEligibilityForContent({
    channel,
    item,
    ...(item !== null && item !== undefined ? { itemValues: item.item_values } : {}),
  });
  const canShowBoostAction =
    itemValuesReady && channelValuesReady
      ? eligibleFromValues
      : eligibleFromValues ||
        (item !== null && item !== undefined
          ? item.can_show_boost_action === true
          : channel.can_show_boost_action === true);

  return (
    <div className={styles.buttons}>
      {directoryRemoved ? null : (
        <SubscribeButton entity={channel} kind={kind} artistAlbums={artistAlbums} />
      )}
      <NotificationIconButton channel={channel} kind={kind} />
      {channel?.feed?.url && (
        <IconButton
          href={channel.feed.url}
          target="_blank"
          rel="noopener noreferrer"
          ariaLabel={tInfo('rss_feed')}
          title={tInfo('rss_feed')}
          color="secondary"
        >
          <FaRss />
        </IconButton>
      )}
      {channel?.channel_about?.website_link_url && (
        <IconButton
          href={channel.channel_about.website_link_url}
          target="_blank"
          rel="noopener noreferrer"
          ariaLabel={tInfo('website')}
          title={tInfo('website')}
          color="secondary"
        >
          <FaGlobe />
        </IconButton>
      )}
      <IconButton
        type="button"
        onClick={() =>
          setModalShare({
            channel,
            item,
            clip,
            item_chapter,
            item_soundbite,
            playlist: null,
            playlist_item: null,
          })
        }
        ariaLabel={tFeatures('share')}
        title={tFeatures('share')}
        color="secondary"
      >
        <FaShareNodes />
      </IconButton>
      {fundingLinks.length > 0 && (
        <IconButton
          type="button"
          onClick={() =>
            setModalFunding(
              itemFundings.length > 0
                ? { channel_fundings: [], item_fundings: [...itemFundings] }
                : { channel_fundings: [...channelFundings], item_fundings: [] }
            )
          }
          ariaLabel={tInfo('funding')}
          title={tInfo('funding')}
          color="secondary"
        >
          <FaCircleDollarToSlot />
        </IconButton>
      )}
      {canShowBoostAction && (
        <IconButton
          type="button"
          onClick={() => setModalBoost({ channel, item })}
          ariaLabel={tValue('boost')}
          title={tValue('boost')}
          color="secondary"
          isGold
        >
          <FaCommentDollar />
        </IconButton>
      )}
    </div>
  );
};
