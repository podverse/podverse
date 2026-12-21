'use client';

import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import type { DTOAccount, DTOChannel, DTOPlaylist } from '@podverse/helpers';
import { shouldOfferFirstSubscribePushPrompt } from '@podverse/helpers';
import { Button, Modal } from '@podverse/ui';

import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { useNotifications } from '../../../contexts/Notifications';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import { useWebDevicePushState } from '../../../hooks/useWebDevicePushState';
import { followedDirectoryArtistAlbumIdTexts } from '../../../lib/artistUnsubscribe';
import type { FirstSubscribePushChoice } from '../../../lib/notifications/firstSubscribePushPrompt';
import {
  applyFirstSubscribePushChoice,
  hasAnsweredFirstSubscribePushPrompt,
  markFirstSubscribePushPromptAnswered,
} from '../../../lib/notifications/firstSubscribePushPrompt';
import { webNotificationsAllowedOnThisDevice } from '../../../lib/notifications/webDevicePushState';
import { requestNotificationPermission } from '../../../lib/notifications/webpush/requestNotificationPermission';
import { UnsubscribeArtistModal } from './UnsubscribeArtistModal';

import styles from '../../../styles/components/Common/Media/Header/SubscribeButton.module.scss';

type SubscribeButtonProps = {
  entity: DTOChannel | DTOPlaylist | DTOAccount;
  kind: 'podcast' | 'artist' | 'album' | 'playlist' | 'profile';
  onEdit?: () => void;
  artistAlbums?: readonly DTOChannel[];
};

function isDTOChannel(entity: SubscribeButtonProps['entity']): entity is DTOChannel {
  return 'feed_id' in entity;
}

function isDTOPlaylist(entity: SubscribeButtonProps['entity']): entity is DTOPlaylist {
  return 'is_default_likes' in entity;
}

function isDTOAccount(entity: SubscribeButtonProps['entity']): entity is DTOAccount {
  return 'verified' in entity;
}

export const SubscribeButton: React.FC<SubscribeButtonProps> = ({
  entity,
  kind,
  onEdit,
  artistAlbums,
}) => {
  const apiRequestService = getApiRequestService();
  const tFeatures = useTranslations('features');
  const tAuthentication = useTranslations('authentication');
  const tMisc = useTranslations('misc');
  const tSettings = useTranslations('settings');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const { setModalLoginRequired } = useModals();
  const { refreshWebPushRegistration, registered } = useNotifications();
  const { devicePushState } = useWebDevicePushState();
  const { tryHandleMembershipGateError } = useMembershipGate();
  const [artistPromptAlbumIdTexts, setArtistPromptAlbumIdTexts] = useState<string[] | null>(null);
  const [artistPromptBusy, setArtistPromptBusy] = useState<
    'artist_only' | 'artist_and_albums' | null
  >(null);
  const artistPromptInFlight = useRef(false);
  const [pushPromptChannelIdText, setPushPromptChannelIdText] = useState<string | null>(null);
  const [pushPromptBusy, setPushPromptBusy] = useState(false);
  const pushPromptInFlight = useRef(false);

  if (kind === 'podcast' || kind === 'artist' || kind === 'album') {
    if (!isDTOChannel(entity)) {
      return null;
    }
    const channel = entity;
    const isSubscribed = loggedInAccount?.account_following_channels?.some(
      (account_following_channel) => account_following_channel.channel_id === channel.id
    );

    const completeSubscribeWithPushChoice = async (choice: FirstSubscribePushChoice) => {
      if (
        pushPromptInFlight.current ||
        loggedInAccount === null ||
        pushPromptChannelIdText === null
      ) {
        return;
      }
      pushPromptInFlight.current = true;
      setPushPromptBusy(true);
      const channelIdText = pushPromptChannelIdText;
      const accountIdText = loggedInAccount.id_text;
      try {
        const updatedAccount = await apiRequestService.reqAccountFollowChannel({
          channel_id_text: channelIdText,
        });
        await setLoggedInAccount(updatedAccount);
        await applyFirstSubscribePushChoice({
          accountIdText,
          channelIdText,
          choice,
        });
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      } finally {
        pushPromptInFlight.current = false;
        setPushPromptBusy(false);
        setPushPromptChannelIdText(null);
      }
    };

    const toggleSubscribe = async () => {
      if (!loggedInAccount) {
        setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
        return;
      }

      try {
        if (isSubscribed) {
          if (kind === 'artist') {
            const followedAlbumIdTexts = followedDirectoryArtistAlbumIdTexts({
              artistIdText: channel.id_text,
              albums: artistAlbums ?? [],
              followingChannelIds: new Set(
                loggedInAccount.account_following_channels?.map((row) => row.channel_id) ?? []
              ),
            });
            if (followedAlbumIdTexts.length > 0) {
              setArtistPromptAlbumIdTexts(followedAlbumIdTexts);
              return;
            }
          }
          const updatedAccount = await apiRequestService.reqAccountUnfollowChannel({
            channel_id_text: channel.id_text,
          });
          await setLoggedInAccount(updatedAccount);
        } else if (
          shouldOfferFirstSubscribePushPrompt({
            hasAnswered: hasAnsweredFirstSubscribePushPrompt(loggedInAccount.id_text),
            notificationsAllowedOnThisDevice: webNotificationsAllowedOnThisDevice({
              devicePushState,
              permission:
                typeof window !== 'undefined' && 'Notification' in window
                  ? Notification.permission
                  : 'default',
            }),
          })
        ) {
          setPushPromptChannelIdText(channel.id_text);
        } else {
          const hasAnswered = hasAnsweredFirstSubscribePushPrompt(loggedInAccount.id_text);
          const permission =
            typeof window !== 'undefined' && 'Notification' in window
              ? Notification.permission
              : 'default';
          const notificationsAllowed = webNotificationsAllowedOnThisDevice({
            devicePushState,
            permission,
          });
          const updatedAccount = await apiRequestService.reqAccountFollowChannel({
            channel_id_text: channel.id_text,
          });
          await setLoggedInAccount(updatedAccount);
          if (!hasAnswered && notificationsAllowed) {
            markFirstSubscribePushPromptAnswered(loggedInAccount.id_text);
            if (permission === 'granted' && !registered && devicePushState !== 'enabled') {
              try {
                await requestNotificationPermission({ quiet: true });
                await refreshWebPushRegistration();
              } catch (registerError) {
                if (!tryHandleMembershipGateError(registerError)) {
                  console.warn(
                    'Could not register this browser for push after subscribe',
                    registerError
                  );
                }
              }
            }
          }
        }
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      }
    };

    const cancelArtistPrompt = () => {
      if (artistPromptInFlight.current) {
        return;
      }
      setArtistPromptAlbumIdTexts(null);
    };

    const runArtistUnsubscribe = async (action: 'artist_only' | 'artist_and_albums') => {
      if (artistPromptInFlight.current || artistPromptAlbumIdTexts === null) {
        return;
      }
      artistPromptInFlight.current = true;
      setArtistPromptBusy(action);
      try {
        const updatedAccount =
          action === 'artist_only'
            ? await apiRequestService.reqAccountUnfollowChannel({
                channel_id_text: channel.id_text,
              })
            : await apiRequestService.reqAccountUnfollowBulk({
                channel_id_texts: [channel.id_text, ...artistPromptAlbumIdTexts],
              });
        await setLoggedInAccount(updatedAccount);
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      } finally {
        artistPromptInFlight.current = false;
        setArtistPromptBusy(null);
        setArtistPromptAlbumIdTexts(null);
      }
    };

    return (
      <>
        <Button className={styles.button} variant="miniGlow" onClick={toggleSubscribe}>
          {isSubscribed ? tFeatures('unsubscribe') : tFeatures('subscribe')}
        </Button>
        <UnsubscribeArtistModal
          isOpen={artistPromptAlbumIdTexts !== null}
          albumCount={artistPromptAlbumIdTexts?.length ?? 0}
          artistTitle={channel.title ?? ''}
          busyAction={artistPromptBusy}
          onCancel={cancelArtistPrompt}
          onArtistOnly={() => {
            void runArtistUnsubscribe('artist_only');
          }}
          onArtistAndAlbums={() => {
            void runArtistUnsubscribe('artist_and_albums');
          }}
        />
        <Modal
          ariaLabel={tSettings('notifications.first_subscribe_push_title')}
          closeButtonAriaLabel={tMisc('close_modal')}
          header={tSettings('notifications.first_subscribe_push_title')}
          isOpen={pushPromptChannelIdText !== null}
          onClose={() => {
            if (pushPromptBusy) {
              return;
            }
            void completeSubscribeWithPushChoice('in_app_only');
          }}
        >
          <Modal.Body>
            <p>{tSettings('notifications.first_subscribe_push_body')}</p>
          </Modal.Body>
          <Modal.Actions>
            <Button
              disabled={pushPromptBusy}
              onClick={() => {
                void completeSubscribeWithPushChoice('in_app_only');
              }}
              type="button"
              variant="secondary"
            >
              {tSettings('notifications.first_subscribe_in_app_only')}
            </Button>
            <Button
              disabled={pushPromptBusy}
              onClick={() => {
                void completeSubscribeWithPushChoice('enable_push');
              }}
              type="button"
              variant="primary"
            >
              {tSettings('notifications.first_subscribe_enable_push')}
            </Button>
          </Modal.Actions>
        </Modal>
      </>
    );
  } else if (kind === 'playlist') {
    if (!isDTOPlaylist(entity)) {
      return null;
    }
    const playlist = entity;
    const isOwner = loggedInAccount?.id_text === playlist?.account?.id_text;

    const isSubscribedPlaylist = loggedInAccount?.account_following_playlists?.some(
      (account_following_playlist) => account_following_playlist.playlist_id === playlist.id
    );

    const toggleSubscribePlaylist = async () => {
      if (!loggedInAccount) {
        setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
        return;
      }

      try {
        if (isSubscribedPlaylist) {
          const updatedAccount = await apiRequestService.reqAccountUnfollowPlaylist({
            playlist_id_text: playlist.id_text,
          });
          await setLoggedInAccount(updatedAccount);
        } else {
          const updatedAccount = await apiRequestService.reqAccountFollowPlaylist({
            playlist_id_text: playlist.id_text,
          });
          await setLoggedInAccount(updatedAccount);
        }
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      }
    };

    if (isOwner) {
      return (
        <Button className={styles.button} variant="miniGlowWarning" onClick={onEdit}>
          {tMisc('edit')}
        </Button>
      );
    }

    return (
      <Button className={styles.button} variant="miniGlow" onClick={toggleSubscribePlaylist}>
        {isSubscribedPlaylist ? tFeatures('unsubscribe') : tFeatures('subscribe')}
      </Button>
    );
  } else if (kind === 'profile') {
    if (!isDTOAccount(entity)) {
      return null;
    }
    const account = entity;
    const isOwner = loggedInAccount?.id_text === account?.id_text;

    const isFollowingAccount = loggedInAccount?.account_following_accounts?.some(
      (account_following_account) => account_following_account.following_account_id === account.id
    );

    const toggleFollowAccount = async () => {
      if (!loggedInAccount) {
        setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
        return;
      }

      try {
        if (isFollowingAccount) {
          const updatedAccount = await apiRequestService.reqAccountUnfollowAccount({
            following_account_id_text: account.id_text,
          });
          await setLoggedInAccount(updatedAccount);
        } else {
          const updatedAccount = await apiRequestService.reqAccountFollowAccount({
            following_account_id_text: account.id_text,
          });
          await setLoggedInAccount(updatedAccount);
        }
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          throw error;
        }
      }
    };

    if (isOwner) {
      return (
        <Button className={styles.button} variant="miniGlowWarning" onClick={onEdit}>
          {tMisc('edit')}
        </Button>
      );
    }

    return (
      <Button className={styles.button} variant="miniGlow" onClick={toggleFollowAccount}>
        {isFollowingAccount ? tFeatures('unsubscribe') : tFeatures('subscribe')}
      </Button>
    );
  }

  return null;
};
