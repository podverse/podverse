'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';
import { FaCircleDollarToSlot, FaCommentDollar, FaGlobe, FaRss } from 'react-icons/fa6';

import type { DTOItem } from '@podverse/helpers';
import {
  appendDistinctImageCandidate,
  buildDTOChannelImageHeroLoadCandidates,
} from '@podverse/helpers';
import { buildAddByRssBoostChannel } from '@podverse/parser-mapping';
import { Button, ImageLightboxModal, SkeletonFlashImage } from '@podverse/ui';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { IMAGES } from '../../../constants/images';
import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import type { AddByRSSArtistFollowedAlbums } from '../../../lib/artistUnsubscribe';
import { countAddByRSSArtistFollowedAlbums } from '../../../lib/artistUnsubscribe';
import {
  followAddByRSSChannelAndQueue,
  unfollowAddByRSSArtistAndAlbums,
  unfollowAddByRSSChannelAndClear,
} from '../../../utils/addByRSS/actions';
import { loadAddByRSSArtistFollowedAlbums } from '../../../utils/addByRSS/artistUnsubscribe';
import { buildAddByRssFundings } from '../../../utils/addByRSS/funding';
import type { AddByRSSFeedRecord } from '../../../utils/addByRSS/types';
import { addByRSSChannelHeaderTriple } from '../../../utils/image/addByRSSChannelHeaderCandidates';
import { channelPathForMedium } from '../../../utils/redirect/mergedIdentity';
import { CommonArtistHeader } from '../../Common/Artist/CommonArtistHeader';
import { CommonArtistHeaderViewDesktop } from '../../Common/Artist/CommonArtistHeaderViewDesktop';
import { CommonArtistHeaderViewTablet } from '../../Common/Artist/CommonArtistHeaderViewTablet';
import { IconButton } from '../../Media/Header/IconButton';
import { UnsubscribeArtistModal } from '../../Media/Header/UnsubscribeArtistModal';

import headerButtonsStyles from '../../../styles/components/Common/Media/Header/HeaderButtons.module.scss';
import subscribeButtonStyles from '../../../styles/components/Common/Media/Header/SubscribeButton.module.scss';
import imageStyles from '../../../styles/components/Common/Media/Podcast/PodcastHeaderImage.module.scss';
import headerDesktopStyles from '../../../styles/components/Common/Media/Podcast/PodcastHeaderViewDesktop.module.scss';
import headerTabletStyles from '../../../styles/components/Common/Media/Podcast/PodcastHeaderViewTablet.module.scss';

const alertPlaceholder = (label: string) => () => {
  window.alert(`Add by RSS: ${label}`);
};

type AddByRSSArtistHeaderProps = {
  feed: AddByRSSFeedRecord;
  boostItem?: DTOItem | null;
};

export const AddByRSSArtistHeader: React.FC<AddByRSSArtistHeaderProps> = ({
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
  const [promptAlbums, setPromptAlbums] = useState<AddByRSSArtistFollowedAlbums | null>(null);
  const [promptBusy, setPromptBusy] = useState<'artist_only' | 'artist_and_albums' | null>(null);
  const promptInFlight = useRef(false);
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
  const detailUrl = `/add-by-rss/artist/${feed.idText}`;
  const isSubscribed = loggedInAccount?.account_following_add_by_rss_channels?.some(
    (following) => following.feed_url === feedUrl
  );

  const toggleSubscribe = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
      return;
    }

    if (promptAlbums !== null || promptInFlight.current) {
      return;
    }

    promptInFlight.current = true;
    setIsUpdating(true);
    try {
      if (isSubscribed) {
        let albums: AddByRSSArtistFollowedAlbums | null = null;
        try {
          albums = await loadAddByRSSArtistFollowedAlbums({
            artist: feed,
            followingChannelIds: new Set(
              loggedInAccount.account_following_channels?.map((row) => row.channel_id) ?? []
            ),
          });
        } catch (error) {
          console.error('Could not read albums for this artist', error);
        }
        if (albums !== null && countAddByRSSArtistFollowedAlbums(albums) > 0) {
          setPromptAlbums(albums);
          return;
        }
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
          resourceType: 'artists',
          title: title ?? null,
          imageUrl: imageUrl ?? null,
        });
        setLoggedInAccount(followed.account);
        if (followed.kind === 'directory') {
          router.replace(
            channelPathForMedium(followed.channel.medium_id, followed.channel.id_text)
          );
        }
      }
    } catch (error) {
      if (tryHandleMembershipGateError(error)) {
        return;
      }
      console.error(error);
      window.alert('Error performing action.');
    } finally {
      promptInFlight.current = false;
      setIsUpdating(false);
    }
  };

  const cancelPrompt = () => {
    if (promptInFlight.current) {
      return;
    }
    setPromptAlbums(null);
  };

  const runPromptAction = async (action: 'artist_only' | 'artist_and_albums') => {
    if (!loggedInAccount || promptAlbums === null || promptInFlight.current) {
      return;
    }
    promptInFlight.current = true;
    setPromptBusy(action);
    try {
      const nextAccount =
        action === 'artist_only'
          ? await unfollowAddByRSSChannelAndClear({
              accountId: loggedInAccount.id_text,
              feedUrl,
              channelIdText: feed.idText,
            })
          : await unfollowAddByRSSArtistAndAlbums({
              accountId: loggedInAccount.id_text,
              artist: { feedUrl, idText: feed.idText },
              albums: promptAlbums,
            });
      setLoggedInAccount(nextAccount);
    } catch (error) {
      console.error(error);
      window.alert('Error performing action.');
    } finally {
      promptInFlight.current = false;
      setPromptBusy(null);
      setPromptAlbums(null);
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
            alt={title || tMedia('music.artist_image')}
            width={IMAGES.HEADER.MOBILE.SQUARE.SIZE}
            height={IMAGES.HEADER.MOBILE.SQUARE.SIZE}
            className={imageStyles.mobile}
          />
          <SkeletonFlashImage
            candidates={candidatesTablet}
            alt={title || tMedia('music.artist_image')}
            width={IMAGES.HEADER.TABLET.SQUARE.SIZE}
            height={IMAGES.HEADER.TABLET.SQUARE.SIZE}
            className={imageStyles.tablet}
          />
          <SkeletonFlashImage
            candidates={candidatesDesktop}
            alt={title || tMedia('music.artist_image')}
            width={IMAGES.HEADER.DESKTOP.SQUARE.SIZE}
            height={IMAGES.HEADER.DESKTOP.SQUARE.SIZE}
            className={imageStyles.desktop}
          />
        </div>
      </button>
      <ImageLightboxModal
        alt={title || tMedia('music.artist_image')}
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
    <>
      <CommonArtistHeader
        desktop={
          <CommonArtistHeaderViewDesktop
            imageNode={headerImage}
            titleNode={titleNode}
            subtitleNode={subtitleNode}
            buttonsNode={buttonsNode}
          />
        }
        tablet={
          <CommonArtistHeaderViewTablet
            imageNode={headerImage}
            titleNode={titleNodeTablet}
            subtitleNode={subtitleNode}
            buttonsNode={buttonsNode}
          />
        }
      />
      <UnsubscribeArtistModal
        isOpen={promptAlbums !== null}
        albumCount={promptAlbums === null ? 0 : countAddByRSSArtistFollowedAlbums(promptAlbums)}
        artistTitle={title}
        busyAction={promptBusy}
        onCancel={cancelPrompt}
        onArtistOnly={() => {
          void runPromptAction('artist_only');
        }}
        onArtistAndAlbums={() => {
          void runPromptAction('artist_and_albums');
        }}
      />
    </>
  );
};
