import {
  CHANNEL_ACTION_CHROME_KEY,
  rememberChannelCanShowBoostAction as rememberChannelCanShowBoostActionMemory,
  rememberChannelIdentity as rememberChannelIdentityMemory,
  rememberChannelNotifications as rememberChannelNotificationsMemory,
  rememberChannelSubscribed as rememberChannelSubscribedMemory,
  snapshotPersistedChannelActionChrome,
} from '../../lib/channelActionChrome';
import {
  rememberChannelBoostActionFromDto,
  rememberChannelsBoostActionFromDtos,
  rememberChannelsBoostActionFromUnknown,
} from '../../lib/rememberChannelBoostAction';
import { getDb, initializeDatabase, schema } from '../db';

const persistChannelActionChrome = async (): Promise<void> => {
  await initializeDatabase();
  const payload = JSON.stringify(snapshotPersistedChannelActionChrome());
  await getDb()
    .insert(schema.kvMeta)
    .values({
      key: CHANNEL_ACTION_CHROME_KEY,
      updatedAt: Date.now(),
      value: payload,
    })
    .onConflictDoUpdate({
      target: schema.kvMeta.key,
      set: {
        updatedAt: Date.now(),
        value: payload,
      },
    });
};

export const rememberChannelSubscribed = (idText: string, isSubscribed: boolean): void => {
  rememberChannelSubscribedMemory(idText, isSubscribed);
};

export const rememberChannelIdentity = (idText: string, channelId: number): void => {
  rememberChannelIdentityMemory(idText, channelId);
  void persistChannelActionChrome();
};

export const rememberChannelNotifications = (idText: string, enabled: boolean): void => {
  rememberChannelNotificationsMemory(idText, enabled);
  void persistChannelActionChrome();
};

export const rememberChannelCanShowBoostAction = (
  idText: string,
  canShowBoostAction: boolean
): void => {
  rememberChannelCanShowBoostActionMemory(idText, canShowBoostAction);
  void persistChannelActionChrome();
};

export const persistRememberedChannelBoostActions = (
  channels: readonly { can_show_boost_action?: boolean; id_text?: string | null }[]
): void => {
  if (rememberChannelsBoostActionFromDtos(channels)) {
    void persistChannelActionChrome();
  }
};

export const persistRememberedChannelBoostAction = (channel: {
  can_show_boost_action?: boolean;
  id_text?: string | null;
}): void => {
  if (rememberChannelBoostActionFromDto(channel)) {
    void persistChannelActionChrome();
  }
};

export const persistRememberedChannelBoostActionsFromUnknown = (
  channels: readonly unknown[]
): void => {
  if (rememberChannelsBoostActionFromUnknown(channels)) {
    void persistChannelActionChrome();
  }
};
