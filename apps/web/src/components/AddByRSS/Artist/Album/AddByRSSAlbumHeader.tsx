'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { FaCircleDollarToSlot, FaCommentDollar, FaGlobe, FaRss } from 'react-icons/fa6';

import type { DTOItem } from '@podverse/helpers';
import {
  appendDistinctImageCandidate,
  buildDTOChannelImageHeroLoadCandidates,
} from '@podverse/helpers';
import { buildAddByRssBoostChannel } from '@podverse/parser-mapping';
import { Button, ImageLightboxModal, SkeletonFlashImage } from '@podverse/ui';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { IMAGES } from '../../../../constants/images';
import { useAccount } from '../../../../contexts/Account';
import { useModals } from '../../../../contexts/Modals';
import { useMembershipGate } from '../../../../hooks/useMembershipGate';
import {
  followAddByRSSChannelAndQueue,
  unfollowAddByRSSChannelAndClear,
} from '../../../../utils/addByRSS/actions';
import { emitAddByRSSFeedChanged } from '../../../../utils/addByRSS/feedChangedEvent';
import { buildAddByRssFundings } from '../../../../utils/addByRSS/funding';
import type { AddByRSSFeedRecord } from '../../../../utils/addByRSS/types';
import { addByRSSChannelHeaderTriple } from '../../../../utils/image/addByRSSChannelHeaderCandidates';
import { channelPathForMedium } from '../../../../utils/redirect/mergedIdentity';
import { CommonAlbumHeader } from '../../../Common/Artist/Album/CommonAlbumHeader';
import { CommonAlbumHeaderViewDesktop } from '../../../Common/Artist/Album/CommonAlbumHeaderViewDesktop';
import { CommonAlbumHeaderViewTablet } from '../../../Common/Artist/Album/CommonAlbumHeaderViewTablet';
import { IconButton } from '../../../Media/Header/IconButton';

import headerButtonsStyles from '../../../../styles/components/Common/Media/Header/HeaderButtons.module.scss';
import subscribeButtonStyles from '../../../../styles/components/Common/Media/Header/SubscribeButton.module.scss';
import imageStyles from '../../../../styles/components/Common/Media/Podcast/PodcastHeaderImage.module.scss';
import headerDesktopStyles from '../../../../styles/components/Common/Media/Podcast/PodcastHeaderViewDesktop.module.scss';
import headerTabletStyles from '../../../../styles/components/Common/Media/Podcast/PodcastHeaderViewTablet.module.scss';

const alertPlaceholder = (label: string) => () => {
  window.alert(`Add by RSS: ${label}`);
};

type AddByRSSAlbumHeaderProps = {
  feed: AddByRSSFeedRecord;
  boostItem?: DTOItem | null;
};

export const AddByRSSAlbumHeader: React.FC<AddByRSSAlbumHeaderProps> = ({
  feed,
  boostItem = null,
}) => {
  const tMedia = useTranslations('media');
  const tAuthentication = useTranslations('authentication');
  const tInfo = useTranslations('info');
  const tValue = useTranslations('value');
  const tFeatures = useTranslations('features');
  const tMisc = useTranslations('misc');
  const router = useRouter();
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const { setModalLoginRequired, setModalBoost, setModalFunding } = useModals();
  const { tryHandleMembershipGateError } = useMembershipGate();
  const [isUpdating, setIsUpdating] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const title = feed.mappedFeed?.channel?.channel?.title ?? feed.title ?? feed.feedUrl;
  const author = feed.mappedFeed?.channel?.about?.author ?? null;
  const feedUrl = feed.feedUrl;
  const websiteUrl = feed.mappedFeed?.channel?.about?.website_link_url ?? null;
  const fundings = buildAddByRssFundings(feed.mappedFeed);
  const hasFunding = fundings.length > 0;
  const boostChannel = buildAddByRssBoostChannel(feed);
  const { canShowBoostAction } = getBoostEligibilityForContent({
    channel: boostChannel,
    item: boostItem ?? null,
    ...(boostItem !== null && boostItem !== undefined ? { itemValues: boostItem.item_values } : {}),
  });
  const channelImages = feed.mappedFeed?.channel?.images;
  const {
    candidatesMobile,
    candidatesTablet,
    candidatesDesktop,
    primaryUrl: imageUrl,
  } = addByRSSChannelHeaderTriple(channelImages, feed.imageUrl);
  const lightboxCandidates = appendDistinctImageCandidate(
    feed.imageUrl ?? undefined,
    buildDTOChannelImageHeroLoadCandidates(channelImages, 'largest', 'greater')
  );
  const detailUrl = `/add-by-rss/album/${feed.idText}`;
  const isSubscribed = loggedInAccount?.account_following_add_by_rss_channels?.some(
    (following) => following.feed_url === feedUrl
  );

  const toggleSubscribe = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
      return;
    }

    setIsUpdating(true);
    try {
      if (isSubscribed) {
        const nextAccount = await unfollowAddByRSSChannelAndClear({
          accountId: loggedInAccount.id_text,
          feedUrl,
          channelIdText: feed.idText,
        });
        setLoggedInAccount(nextAccount);
      } else {
        const followed = await followAddByRSSChannelAndQueue({
          accountId: loggedInAccount.id_text,
          feedUrl,
          resourceType: 'albums',
          title: title ?? null,
          imageUrl: imageUrl ?? null,
          seedRecord: feed,
        });
        setLoggedInAccount(followed.account);
        if (followed.kind === 'directory') {
          router.replace(
            channelPathForMedium(followed.channel.medium_id, followed.channel.id_text)
          );
          return;
        }
        emitAddByRSSFeedChanged(feedUrl);
      }
    } catch (error) {
      if (tryHandleMembershipGateError(error)) {
        return;
      }
      console.error(error);
      window.alert('Error performing action.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBoostClick = () => {
    if (!boostChannel) {
      alertPlaceholder(tValue('boost'))();
      return;
    }
    setModalBoost({ channel: boostChannel, item: boostItem ?? null });
  };

  const handleFundingClick = () => {
    setModalFunding({
      channel_fundings: fundings.map((funding) => ({
        ...funding,
        channel_id: feed.id,
      })),
      item_fundings: [],
    });
  };

  const buttonsNode = (
    <div className={headerButtonsStyles.buttons}>
      <Button
        className={subscribeButtonStyles.button}
        variant="miniGlow"
        onClick={toggleSubscribe}
        isLoading={isUpdating}
      >
        {isSubscribed ? tFeatures('unsubscribe') : tFeatures('subscribe')}
      </Button>
      {feedUrl && (
        <IconButton
          href={feedUrl}
          target="_blank"
          rel="noopener noreferrer"
          ariaLabel={tInfo('rss_feed')}
          title={tInfo('rss_feed')}
          color="secondary"
        >
          <FaRss />
        </IconButton>
      )}
      {websiteUrl && (
        <IconButton
          href={websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          ariaLabel={tInfo('website')}
          title={tInfo('website')}
          color="secondary"
        >
          <FaGlobe />
        </IconButton>
      )}
      {hasFunding && (
        <IconButton
          type="button"
          onClick={handleFundingClick}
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
          onClick={handleBoostClick}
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

  const headerImage = (
    <>
      <button
        aria-label={tMisc('image_preview_dialog')}
        className={imageStyles.headerImageClickable}
        type="button"
        onClick={() => setLightboxOpen(true)}
      >
        <div className={imageStyles.headerImageWrapper}>
          <SkeletonFlashImage
            candidates={candidatesMobile}
            alt={title || tMedia('music.album_image')}
            width={IMAGES.HEADER.MOBILE.SQUARE.SIZE}
            height={IMAGES.HEADER.MOBILE.SQUARE.SIZE}
            className={imageStyles.mobile}
          />
          <SkeletonFlashImage
            candidates={candidatesTablet}
            alt={title || tMedia('music.album_image')}
            width={IMAGES.HEADER.TABLET.SQUARE.SIZE}
            height={IMAGES.HEADER.TABLET.SQUARE.SIZE}
            className={imageStyles.tablet}
          />
          <SkeletonFlashImage
            candidates={candidatesDesktop}
            alt={title || tMedia('music.album_image')}
            width={IMAGES.HEADER.DESKTOP.SQUARE.SIZE}
            height={IMAGES.HEADER.DESKTOP.SQUARE.SIZE}
            className={imageStyles.desktop}
          />
        </div>
      </button>
      <ImageLightboxModal
        alt={title || tMedia('music.album_image')}
        ariaLabel={tMisc('image_preview_dialog')}
        candidates={lightboxCandidates}
        closeButtonAriaLabel={tMisc('close_modal')}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );

  const titleNode = (
    <Link className={headerDesktopStyles.titleLink} href={detailUrl}>
      <h1 className={headerDesktopStyles.title}>{title}</h1>
    </Link>
  );

  const titleNodeTablet = (
    <Link className={headerTabletStyles.titleLink} href={detailUrl}>
      <h1 className={headerTabletStyles.title}>{title}</h1>
    </Link>
  );

  const subtitleNode = <>{author && <span>{author}</span>}</>;

  return (
    <CommonAlbumHeader
      desktop={
        <CommonAlbumHeaderViewDesktop
          imageNode={headerImage}
          titleNode={titleNode}
          subtitleNode={subtitleNode}
          buttonsNode={buttonsNode}
        />
      }
      tablet={
        <CommonAlbumHeaderViewTablet
          imageNode={headerImage}
          titleNode={titleNodeTablet}
          subtitleNode={subtitleNode}
          buttonsNode={buttonsNode}
        />
      }
    />
  );
};
