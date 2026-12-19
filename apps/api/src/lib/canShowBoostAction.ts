import type { Channel, Item } from '@podverse/orm';
import { ChannelMetaBoost, ChannelValue, getDataSourceRead, ItemValue } from '@podverse/orm';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

type BoostAttachValue = {
  method: string;
  type: string;
};

type BoostAttachChannel = {
  id: number;
  can_show_boost_action?: boolean;
  channel_meta_boost?: { node?: string; standard: string } | null;
  channel_values?: readonly BoostAttachValue[];
  podcast_guid?: string | null;
};

type BoostAttachItem = {
  id?: number;
  can_show_boost_action?: boolean;
  channel?: BoostAttachChannel | null;
  channel_id?: number | string;
  guid?: string | null;
  item_values?: readonly BoostAttachValue[];
};

type ChannelValueLeanRow = {
  channel_id: number;
  method: string;
  type: string;
};

type ChannelMetaBoostLeanRow = {
  channel_id: number;
  node: string;
  standard: string;
};

type ItemValueLeanRow = {
  item_id: number;
  method: string;
  type: string;
};

type ChannelBoostInputs = {
  channel_meta_boost: { node: string; standard: string } | null;
  channel_values: readonly BoostAttachValue[];
  podcast_guid: string | null;
};

const distinctIntegerIds = (values: readonly number[]): number[] => {
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const value of values) {
    if (!Number.isInteger(value) || seen.has(value)) {
      continue;
    }
    seen.add(value);
    ids.push(value);
  }
  return ids;
};

const readInteger = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) ? parsed : null;
  }
  return null;
};

const isChannelValueLeanRow = (value: unknown): value is ChannelValueLeanRow => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (!('channel_id' in value) || !('type' in value) || !('method' in value)) {
    return false;
  }
  return (
    readInteger(value.channel_id) !== null &&
    typeof value.type === 'string' &&
    typeof value.method === 'string'
  );
};

const isChannelMetaBoostLeanRow = (value: unknown): value is ChannelMetaBoostLeanRow => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (!('channel_id' in value) || !('standard' in value) || !('node' in value)) {
    return false;
  }
  return (
    readInteger(value.channel_id) !== null &&
    typeof value.standard === 'string' &&
    typeof value.node === 'string'
  );
};

const isItemValueLeanRow = (value: unknown): value is ItemValueLeanRow => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (!('item_id' in value) || !('type' in value) || !('method' in value)) {
    return false;
  }
  return (
    readInteger(value.item_id) !== null &&
    typeof value.type === 'string' &&
    typeof value.method === 'string'
  );
};

const collectChannels = (args: {
  channels?: Iterable<BoostAttachChannel | null | undefined>;
  items?: Iterable<BoostAttachItem | Item | null | undefined>;
}): BoostAttachChannel[] => {
  const channels: BoostAttachChannel[] = [];
  if (args.channels !== undefined) {
    for (const channel of args.channels) {
      if (channel !== null && channel !== undefined) {
        channels.push(channel);
      }
    }
  }
  if (args.items !== undefined) {
    for (const item of args.items) {
      if (item === null || item === undefined) {
        continue;
      }
      if (item.channel !== null && item.channel !== undefined) {
        channels.push(item.channel);
      }
    }
  }
  return channels;
};

const collectItems = (
  items: Iterable<BoostAttachItem | Item | null | undefined> | undefined
): BoostAttachItem[] => {
  const collected: BoostAttachItem[] = [];
  if (items === undefined) {
    return collected;
  }
  for (const item of items) {
    if (item !== null && item !== undefined) {
      collected.push(item);
    }
  }
  return collected;
};

const channelValuesAlreadyLoaded = (channel: BoostAttachChannel): boolean =>
  Array.isArray(channel.channel_values);

const itemValuesAlreadyLoaded = (item: BoostAttachItem): boolean => Array.isArray(item.item_values);

const toEligibilityValues = (
  values: readonly BoostAttachValue[] | undefined
): { channel_value_recipients: []; id: number; method: string; suggested: null; type: string }[] =>
  (values ?? []).map((value, index) => ({
    channel_value_recipients: [],
    id: index,
    method: value.method,
    suggested: null,
    type: value.type,
  }));

const toEligibilityItemValues = (
  values: readonly BoostAttachValue[] | undefined
): { id: number; item_value_recipients: []; method: string; suggested: null; type: string }[] =>
  (values ?? []).map((value, index) => ({
    id: index,
    item_value_recipients: [],
    method: value.method,
    suggested: null,
    type: value.type,
  }));

const channelBoostInputsFromLoaded = (channel: BoostAttachChannel): ChannelBoostInputs => ({
  channel_meta_boost:
    channel.channel_meta_boost === undefined || channel.channel_meta_boost === null
      ? null
      : {
          node: channel.channel_meta_boost.node ?? '',
          standard: channel.channel_meta_boost.standard,
        },
  channel_values: channel.channel_values ?? [],
  podcast_guid: channel.podcast_guid ?? null,
});

const setCanShowBoostAction = (channel: BoostAttachChannel): void => {
  channel.can_show_boost_action = getBoostEligibilityForContent({
    channel: {
      channel_meta_boost: channelBoostInputsFromLoaded(channel).channel_meta_boost,
      channel_values: toEligibilityValues(channel.channel_values),
      podcast_guid: channel.podcast_guid ?? null,
    },
  }).canShowBoostAction;
};

const loadLeanBoostInputs = async (
  channelIds: readonly number[]
): Promise<{
  metaByChannel: Map<number, { node: string; standard: string }>;
  valuesByChannel: Map<number, { method: string; type: string }[]>;
}> => {
  const valuesByChannel = new Map<number, { method: string; type: string }[]>();
  const metaByChannel = new Map<number, { node: string; standard: string }>();
  if (channelIds.length === 0) {
    return { metaByChannel, valuesByChannel };
  }

  const valueRows: unknown[] = await getDataSourceRead()
    .getRepository(ChannelValue)
    .createQueryBuilder('channel_value')
    .innerJoin('channel_value.channel', 'channel')
    .select('channel.id', 'channel_id')
    .addSelect('channel_value.type', 'type')
    .addSelect('channel_value.method', 'method')
    .where('channel.id IN (:...ids)', { ids: channelIds })
    .getRawMany();

  for (const row of valueRows) {
    if (!isChannelValueLeanRow(row)) {
      continue;
    }
    const channelId = readInteger(row.channel_id);
    if (channelId === null) {
      continue;
    }
    const list = valuesByChannel.get(channelId) ?? [];
    list.push({ method: row.method, type: row.type });
    valuesByChannel.set(channelId, list);
  }

  const metaRows: unknown[] = await getDataSourceRead()
    .getRepository(ChannelMetaBoost)
    .createQueryBuilder('channel_meta_boost')
    .innerJoin('channel_meta_boost.channel', 'channel')
    .select('channel.id', 'channel_id')
    .addSelect('channel_meta_boost.standard', 'standard')
    .addSelect('channel_meta_boost.node', 'node')
    .where('channel.id IN (:...ids)', { ids: channelIds })
    .getRawMany();

  for (const row of metaRows) {
    if (!isChannelMetaBoostLeanRow(row)) {
      continue;
    }
    const channelId = readInteger(row.channel_id);
    if (channelId === null) {
      continue;
    }
    metaByChannel.set(channelId, { node: row.node, standard: row.standard });
  }

  return { metaByChannel, valuesByChannel };
};

const loadLeanItemValues = async (
  itemIds: readonly number[]
): Promise<Map<number, { method: string; type: string }[]>> => {
  const valuesByItem = new Map<number, { method: string; type: string }[]>();
  if (itemIds.length === 0) {
    return valuesByItem;
  }

  const valueRows: unknown[] = await getDataSourceRead()
    .getRepository(ItemValue)
    .createQueryBuilder('item_value')
    .innerJoin('item_value.item', 'item')
    .select('item.id', 'item_id')
    .addSelect('item_value.type', 'type')
    .addSelect('item_value.method', 'method')
    .where('item.id IN (:...ids)', { ids: itemIds })
    .getRawMany();

  for (const row of valueRows) {
    if (!isItemValueLeanRow(row)) {
      continue;
    }
    const itemId = readInteger(row.item_id);
    if (itemId === null) {
      continue;
    }
    const list = valuesByItem.get(itemId) ?? [];
    list.push({ method: row.method, type: row.type });
    valuesByItem.set(itemId, list);
  }

  return valuesByItem;
};

const itemChannelId = (item: BoostAttachItem): number | null =>
  readInteger(item.channel?.id) ?? readInteger(item.channel_id);

const resolveChannelBoostInputs = (
  item: BoostAttachItem,
  channelsById: Map<number, BoostAttachChannel>,
  lean: {
    metaByChannel: Map<number, { node: string; standard: string }>;
    valuesByChannel: Map<number, { method: string; type: string }[]>;
  }
): ChannelBoostInputs | null => {
  const nested = item.channel;
  if (nested !== null && nested !== undefined && channelValuesAlreadyLoaded(nested)) {
    return channelBoostInputsFromLoaded(nested);
  }

  const channelId = itemChannelId(item);
  if (channelId === null) {
    return nested === null || nested === undefined ? null : channelBoostInputsFromLoaded(nested);
  }

  const known = channelsById.get(channelId);
  if (known !== undefined && channelValuesAlreadyLoaded(known)) {
    return channelBoostInputsFromLoaded(known);
  }

  const values = lean.valuesByChannel.get(channelId) ?? [];
  const meta = lean.metaByChannel.get(channelId);
  return {
    channel_meta_boost: meta === undefined ? null : meta,
    channel_values: values,
    podcast_guid: known?.podcast_guid ?? nested?.podcast_guid ?? null,
  };
};

const setItemCanShowBoostAction = (
  item: BoostAttachItem,
  channelInputs: ChannelBoostInputs | null,
  itemValues: readonly BoostAttachValue[]
): void => {
  item.can_show_boost_action = getBoostEligibilityForContent({
    channel:
      channelInputs === null
        ? null
        : {
            channel_meta_boost: channelInputs.channel_meta_boost,
            channel_values: toEligibilityValues(channelInputs.channel_values),
            podcast_guid: channelInputs.podcast_guid,
          },
    item: { guid: item.guid ?? null },
    itemValues: toEligibilityItemValues(itemValues),
  }).canShowBoostAction;
};

/**
 * Sets `can_show_boost_action` on every channel passed, on each item's embedded channel, and on
 * each item. Uses already-loaded value rows when present. List payloads load type/method and
 * MetaBoost standard without recipient rows.
 */
export async function attachCanShowBoostAction(args: {
  channels?: Iterable<BoostAttachChannel | Channel | null | undefined>;
  items?: Iterable<BoostAttachItem | Item | null | undefined>;
}): Promise<void> {
  const channels = collectChannels(args);
  const items = collectItems(args.items);
  const channelsById = new Map<number, BoostAttachChannel>();
  for (const channel of channels) {
    channelsById.set(channel.id, channel);
  }

  const needsFetch: BoostAttachChannel[] = [];
  const channelIdsToFetch: number[] = [];

  for (const channel of channels) {
    if (channelValuesAlreadyLoaded(channel)) {
      setCanShowBoostAction(channel);
      continue;
    }
    needsFetch.push(channel);
    channelIdsToFetch.push(channel.id);
  }

  for (const item of items) {
    const channelId = itemChannelId(item);
    if (channelId === null) {
      continue;
    }
    const known = channelsById.get(channelId);
    if (known !== undefined && channelValuesAlreadyLoaded(known)) {
      continue;
    }
    if (
      item.channel !== null &&
      item.channel !== undefined &&
      channelValuesAlreadyLoaded(item.channel)
    ) {
      continue;
    }
    channelIdsToFetch.push(channelId);
  }

  const lean = await loadLeanBoostInputs(distinctIntegerIds(channelIdsToFetch));

  for (const channel of needsFetch) {
    const values = lean.valuesByChannel.get(channel.id) ?? [];
    const meta = lean.metaByChannel.get(channel.id);
    channel.can_show_boost_action = getBoostEligibilityForContent({
      channel: {
        channel_meta_boost: meta === undefined ? null : meta,
        channel_values: toEligibilityValues(values),
        podcast_guid: channel.podcast_guid ?? null,
      },
    }).canShowBoostAction;
  }

  const itemsNeedingValues = items.filter(
    (item) => !itemValuesAlreadyLoaded(item) && readInteger(item.id) !== null
  );
  const itemValuesById = await loadLeanItemValues(
    distinctIntegerIds(
      itemsNeedingValues.flatMap((item) => {
        const id = readInteger(item.id);
        return id === null ? [] : [id];
      })
    )
  );

  for (const item of items) {
    const loadedValues = itemValuesAlreadyLoaded(item) ? (item.item_values ?? []) : null;
    const fetchedId = readInteger(item.id);
    const itemValues =
      loadedValues ?? (fetchedId === null ? [] : (itemValuesById.get(fetchedId) ?? []));
    setItemCanShowBoostAction(
      item,
      resolveChannelBoostInputs(item, channelsById, lean),
      itemValues
    );
  }
}
