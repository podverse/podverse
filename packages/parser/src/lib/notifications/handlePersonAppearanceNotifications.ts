import { config as projectConfig } from '@parser/config/index.js';
import { loggerService } from '@parser/factories/loggerService.js';

import type {
  AccountNotificationTypeEnum,
  NotificationCategoryValues,
  PersonAppearanceItem,
  PersonAppearanceSelection,
} from '@podverse/helpers';
import {
  formatPersonAppearanceTitle,
  getDefaultNotificationCategoryPreference,
  NotificationCategoryEnum,
  selectPersonAppearanceNotifications,
} from '@podverse/helpers';
import type {
  NotificationMessageType,
  UPSubscription,
  WebPushSubscription,
} from '@podverse/notifications';
import type { Channel, Item } from '@podverse/orm';
import {
  AccountFCMDeviceService,
  AccountNotificationPersonService,
  AccountNotificationPreferenceService,
  AccountUPDeviceService,
  AccountWebPushDeviceService,
  ItemService,
} from '@podverse/orm';

import type { DeviceWithLocale, ItemNotificationData } from './sharedNotificationHelpers.js';
import {
  buildItemNotificationPayload,
  convertPlatform,
  createInAppNotificationsForAccounts,
  getBestImageUrl,
  getInAppNotificationLinkPath,
  groupDevicesByLocaleAndPlatform,
  loadChannelImages,
  sendItemNotifications,
} from './sharedNotificationHelpers.js';

type CategoryDelivery = {
  devices: DeviceWithLocale[];
  inAppEnabledAccountIds: Set<number>;
  pushEnabledAccountIds: Set<number>;
  upByAccount: Map<number, { locale: string; subscription: UPSubscription }[]>;
  webPushByAccount: Map<number, { locale: string; subscription: WebPushSubscription }[]>;
};

function defaultLocale(): string {
  const locale = projectConfig.defaults.account.settings.locale;
  return locale !== undefined && locale !== '' ? locale : 'en-US';
}

function pubDateMs(item: Item): number {
  if (item.pub_date === null || item.pub_date === undefined) {
    return 0;
  }
  const ms = new Date(item.pub_date).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

async function loadCategoryDelivery(
  accountIds: number[],
  category: NotificationCategoryValues
): Promise<CategoryDelivery> {
  const empty: CategoryDelivery = {
    devices: [],
    inAppEnabledAccountIds: new Set(),
    pushEnabledAccountIds: new Set(),
    upByAccount: new Map(),
    webPushByAccount: new Map(),
  };
  if (accountIds.length === 0) {
    return empty;
  }

  const preferenceService = new AccountNotificationPreferenceService();
  const defaultPreference = getDefaultNotificationCategoryPreference(category);
  const preferences = await preferenceService.getForAccountsAndCategory(accountIds, category);
  const preferenceByAccountId = new Map(
    preferences.map((preference) => [preference.account_id, preference])
  );
  const inAppEnabledAccountIds = new Set<number>();
  const pushEnabledAccountIds = new Set<number>();
  for (const accountId of accountIds) {
    const preference = preferenceByAccountId.get(accountId);
    if ((preference?.in_app_enabled ?? defaultPreference.in_app_enabled) === true) {
      inAppEnabledAccountIds.add(accountId);
    }
    if ((preference?.push_enabled ?? defaultPreference.push_enabled) === true) {
      pushEnabledAccountIds.add(accountId);
    }
  }

  const pushIds = [...pushEnabledAccountIds];
  if (pushIds.length === 0) {
    return { ...empty, inAppEnabledAccountIds, pushEnabledAccountIds };
  }

  const fcmDevices = await new AccountFCMDeviceService().getAllForAccountIds(pushIds);
  const webPushDevices = await new AccountWebPushDeviceService().getAllForAccountIds(pushIds);
  const upDevices = await new AccountUPDeviceService().getAllForAccountIds(pushIds);
  const devices: DeviceWithLocale[] = fcmDevices.map((device) => ({
    account_id: device.account_id,
    fcm_token: device.fcm_token,
    locale: device.locale || defaultLocale(),
    platform: convertPlatform(device.platform),
  }));
  const webPushByAccount = new Map<
    number,
    { locale: string; subscription: WebPushSubscription }[]
  >();
  for (const device of webPushDevices) {
    const list = webPushByAccount.get(device.account_id) ?? [];
    list.push({
      locale: device.locale || defaultLocale(),
      subscription: {
        endpoint: device.endpoint,
        keys: { auth: device.auth, p256dh: device.p256dh },
      },
    });
    webPushByAccount.set(device.account_id, list);
  }
  const upByAccount = new Map<number, { locale: string; subscription: UPSubscription }[]>();
  for (const device of upDevices) {
    const list = upByAccount.get(device.account_id) ?? [];
    list.push({
      locale: device.locale || defaultLocale(),
      subscription: { up_auth_key: device.up_auth_key, up_endpoint: device.up_endpoint },
    });
    upByAccount.set(device.account_id, list);
  }
  return { devices, inAppEnabledAccountIds, pushEnabledAccountIds, upByAccount, webPushByAccount };
}

function groupSelections(
  selections: PersonAppearanceSelection[],
  localeByAccount: Map<number, string>
): Map<
  string,
  { accountIds: number[]; itemId: number; locale: string; selection: PersonAppearanceSelection }
> {
  const groups = new Map<
    string,
    { accountIds: number[]; itemId: number; locale: string; selection: PersonAppearanceSelection }
  >();
  for (const selection of selections) {
    const locale = localeByAccount.get(selection.accountId) ?? defaultLocale();
    const personKey = selection.people.map((person) => person.personId).join(',');
    const key = `${selection.itemId}:${locale}:${personKey}`;
    const existing = groups.get(key);
    if (existing === undefined) {
      groups.set(key, {
        accountIds: [selection.accountId],
        itemId: selection.itemId,
        locale,
        selection,
      });
      continue;
    }
    existing.accountIds.push(selection.accountId);
  }
  return groups;
}

function subscriptionsForLocale(
  byAccount: Map<number, { locale: string; subscription: WebPushSubscription }[]>,
  accountIds: Set<number>
): Map<string, WebPushSubscription[]> {
  const grouped = new Map<string, WebPushSubscription[]>();
  for (const accountId of accountIds) {
    for (const entry of byAccount.get(accountId) ?? []) {
      const list = grouped.get(entry.locale) ?? [];
      list.push(entry.subscription);
      grouped.set(entry.locale, list);
    }
  }
  return grouped;
}

function upSubscriptionsForLocale(
  byAccount: Map<number, { locale: string; subscription: UPSubscription }[]>,
  accountIds: Set<number>
): Map<string, UPSubscription[]> {
  const grouped = new Map<string, UPSubscription[]>();
  for (const accountId of accountIds) {
    for (const entry of byAccount.get(accountId) ?? []) {
      const list = grouped.get(entry.locale) ?? [];
      list.push(entry.subscription);
      grouped.set(entry.locale, list);
    }
  }
  return grouped;
}

/**
 * Sends one person-appearance alert per account for this parse.
 * Accounts that already have the matching show alert type are skipped, including items the
 * one-per-parse show cap did not announce.
 */
export async function handlePersonAppearanceNotifications(params: {
  channel: Channel;
  itemGuids: string[];
  itemGuidEnclosureUrls: string[];
  coveringType: AccountNotificationTypeEnum;
  linkMessageType: NotificationMessageType;
}): Promise<void> {
  try {
    if (params.itemGuids.length === 0 && params.itemGuidEnclosureUrls.length === 0) {
      return;
    }

    const itemService = new ItemService();
    const loaded: Item[] = [];
    if (params.itemGuids.length > 0) {
      loaded.push(
        ...(await itemService.getManyByGuid(params.channel, params.itemGuids, {
          relations: { item_images: true },
        }))
      );
    }
    if (params.itemGuidEnclosureUrls.length > 0) {
      loaded.push(
        ...(await itemService.getManyByGuidEnclosureUrl(
          params.channel,
          params.itemGuidEnclosureUrls,
          {
            relations: { item_images: true },
          }
        ))
      );
    }
    const itemsById = new Map<number, Item>();
    for (const item of loaded) {
      itemsById.set(item.id, item);
    }
    const items = [...itemsById.values()];
    if (items.length === 0) {
      return;
    }

    const fanout = await new AccountNotificationPersonService().loadFanout({
      channelId: params.channel.id,
      coveringType: params.coveringType,
      defaultLocale: defaultLocale(),
      itemIds: items.map((item) => item.id),
    });
    if (fanout === null || fanout.subscribers.length === 0) {
      return;
    }

    const appearanceItems: PersonAppearanceItem[] = items.map((item) => ({
      credits: fanout.creditsByItemId.get(item.id) ?? [],
      itemId: item.id,
      pubDateMs: pubDateMs(item),
    }));
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(fanout.coveredAccountIds),
      items: appearanceItems,
      subscriptions: fanout.subscribers.map((subscriber) => ({
        accountId: subscriber.accountId,
        notifyForHostedShows: subscriber.notifyForHostedShows,
        personId: subscriber.personId,
      })),
    });
    if (selections.length === 0) {
      return;
    }

    const localeByAccount = new Map(
      fanout.subscribers.map((subscriber) => [subscriber.accountId, subscriber.locale])
    );
    const delivery = await loadCategoryDelivery(
      [...new Set(selections.map((selection) => selection.accountId))],
      NotificationCategoryEnum.NewContent
    );
    const channelImages = await loadChannelImages(params.channel);
    const groups = groupSelections(selections, localeByAccount);

    for (const group of groups.values()) {
      const item = itemsById.get(group.itemId);
      if (item === undefined) {
        continue;
      }
      const names = group.selection.people.map((person) => person.displayName);
      const sentence = formatPersonAppearanceTitle(names, item.title || '', group.locale);
      const linkData: ItemNotificationData = {
        channelIdText: params.channel.id_text,
        channelTitle: params.channel.title || '',
        imageUrl: getBestImageUrl(item, channelImages),
        itemIdText: item.id_text,
        itemTitle: item.title || '',
        mediumId: params.channel.medium_id,
        messageType: params.linkMessageType,
      };
      const inAppAccountIds = group.accountIds.filter((accountId) =>
        delivery.inAppEnabledAccountIds.has(accountId)
      );
      if (inAppAccountIds.length > 0) {
        await createInAppNotificationsForAccounts({
          accountIds: inAppAccountIds,
          body: linkData.channelTitle,
          category: NotificationCategoryEnum.NewContent,
          linkPath: getInAppNotificationLinkPath(linkData),
          payload: buildItemNotificationPayload(linkData, {
            personIdTexts: group.selection.people.map((person) => person.personIdText),
            type: 'person-appearance',
          }),
          title: sentence,
        });
      }

      const pushAccountIds = new Set(
        group.accountIds.filter((accountId) => delivery.pushEnabledAccountIds.has(accountId))
      );
      if (pushAccountIds.size === 0) {
        continue;
      }
      const devices = delivery.devices.filter((device) => pushAccountIds.has(device.account_id));
      const webPush = subscriptionsForLocale(delivery.webPushByAccount, pushAccountIds);
      const up = upSubscriptionsForLocale(delivery.upByAccount, pushAccountIds);
      await sendItemNotifications(
        [{ ...linkData, itemTitle: sentence }],
        groupDevicesByLocaleAndPlatform(devices),
        webPush,
        up
      );
    }
  } catch (error) {
    loggerService.logError('handlePersonAppearanceNotifications', error as Error);
  }
}
