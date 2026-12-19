import type { Channel, Item } from '@podverse/orm';
import { ChannelMetaBoost, ChannelValue, getDataSourceRead } from '@podverse/orm';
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
  channel?: BoostAttachChannel | null;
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

const channelValuesAlreadyLoaded = (channel: BoostAttachChannel): boolean =>
  Array.isArray(channel.channel_values);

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

const setCanShowBoostAction = (channel: BoostAttachChannel): void => {
  channel.can_show_boost_action = getBoostEligibilityForContent({
    channel: {
      channel_meta_boost:
        channel.channel_meta_boost === undefined || channel.channel_meta_boost === null
          ? null
          : {
              node: channel.channel_meta_boost.node ?? '',
              standard: channel.channel_meta_boost.standard,
            },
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

/**
 * Sets `can_show_boost_action` on every channel passed, and on each item's embedded channel.
 * Uses already-loaded value rows when present. List payloads load type/method and MetaBoost
 * standard in two queries, without recipient rows.
 */
export async function attachCanShowBoostAction(args: {
  channels?: Iterable<BoostAttachChannel | Channel | null | undefined>;
  items?: Iterable<BoostAttachItem | Item | null | undefined>;
}): Promise<void> {
  const channels = collectChannels(args);
  const needsFetch: BoostAttachChannel[] = [];

  for (const channel of channels) {
    if (channelValuesAlreadyLoaded(channel)) {
      setCanShowBoostAction(channel);
      continue;
    }
    needsFetch.push(channel);
  }

  const { metaByChannel, valuesByChannel } = await loadLeanBoostInputs(
    distinctIntegerIds(needsFetch.map((channel) => channel.id))
  );

  for (const channel of needsFetch) {
    const values = valuesByChannel.get(channel.id) ?? [];
    const meta = metaByChannel.get(channel.id);
    channel.can_show_boost_action = getBoostEligibilityForContent({
      channel: {
        channel_meta_boost: meta === undefined ? null : meta,
        channel_values: toEligibilityValues(values),
        podcast_guid: channel.podcast_guid ?? null,
      },
    }).canShowBoostAction;
  }
}
