'use client';

import { useTranslations } from 'next-intl';
import { FaBell, FaBellSlash } from 'react-icons/fa6';

import type { DTOChannel } from '@podverse/helpers';
import { shouldAutoPromptPushFromChannelBell } from '@podverse/helpers';

import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { useNotifications } from '../../../contexts/Notifications';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import { useWebDevicePushState } from '../../../hooks/useWebDevicePushState';
import { hasShownSignInPushPrompt } from '../../../lib/notifications/signInPushPrompt';
import { requestNotificationPermission } from '../../../lib/notifications/webpush/requestNotificationPermission';
import { IconButton } from '../Header/IconButton';

type NotificationIconButtonProps = {
  channel: DTOChannel;
  kind: 'podcast' | 'artist' | 'album' | 'playlist';
};

export const NotificationIconButton: React.FC<NotificationIconButtonProps> = ({
  channel,
  kind,
}) => {
  const apiRequestService = getApiRequestService();
  if (kind === 'playlist') {
    return null;
  }

  const tFeatures = useTranslations('features');
  const tInstructions = useTranslations('instructions');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const { setModalLoginRequired } = useModals();
  const { blockUnlessFeature, tryHandleMembershipGateError } = useMembershipGate();
  const { refreshWebPushRegistration } = useNotifications();
  const { devicePushState } = useWebDevicePushState();

  const isSubscribed = loggedInAccount?.account_notification_channels?.some(
    (account_notification_channel) => account_notification_channel.channel_id === channel.id
  );

  const toggleNotification = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_enable_notifications'),
      });
      return;
    }

    try {
      if (isSubscribed) {
        const updatedAccount = await apiRequestService.reqAccountNotificationChannelDelete({
          channel_id_text: channel.id_text,
        });
        await setLoggedInAccount(updatedAccount);
      } else {
        if (blockUnlessFeature('notifications')) {
          return;
        }

        const autoPromptPush = shouldAutoPromptPushFromChannelBell({
          devicePushState,
          signInPushPromptShown: hasShownSignInPushPrompt(loggedInAccount.id_text),
        });
        if (autoPromptPush) {
          await requestNotificationPermission();
          await refreshWebPushRegistration();
        }

        const updatedAccount = await apiRequestService.reqAccountNotificationChannelCreate({
          channel_id_text: channel.id_text,
        });
        await setLoggedInAccount(updatedAccount);
      }
    } catch (error) {
      if (!tryHandleMembershipGateError(error)) {
        throw error;
      }
    }
  };

  const iconNode = isSubscribed ? <FaBell /> : <FaBellSlash />;

  const label = isSubscribed
    ? tFeatures(`notifications.disable_notifications_for_this_${kind}`)
    : tFeatures(`notifications.enable_notifications_for_this_${kind}`);

  return (
    <IconButton
      type="button"
      onClick={() => toggleNotification()}
      ariaLabel={label}
      title={label}
      color="secondary"
      isGold={isSubscribed}
    >
      {iconNode}
    </IconButton>
  );
};
