import type { DTOChannel } from '@podverse/helpers';
import { boostRailKey, isKnownBoostRailKey } from '@podverse/v4v-helpers';

import type { MetaBoost } from './metaBoost.js';
import { resolveMetaBoostFromApiValueMetadata } from './metaBoostStandard.js';

export type BoostEligibilityChannel = {
  channel_meta_boost?: DTOChannel['channel_meta_boost'];
  channel_values?: DTOChannel['channel_values'];
  podcast_guid?: string | null;
};

export type BoostEligibilityItem = {
  guid?: string | null;
};

export type BoostEligibilityValueBlock = {
  type: string;
  method: string;
  channel_value_recipients?: readonly { type: string }[] | null;
  item_value_recipients?: readonly { type: string }[] | null;
};

type BoostEligibilityInput = {
  channel: BoostEligibilityChannel | null;
  item?: BoostEligibilityItem | null;
  itemGuid?: string | null;
  /**
   * Non-empty: rail detection uses this list.
   * Empty or omitted: rail detection uses channel_values.
   */
  itemValues?: readonly BoostEligibilityValueBlock[] | null;
};

export type MbrssMessagesScope =
  { type: 'channel'; podcastGuid: string } | { type: 'item'; itemGuid: string };

export type BoostEligibility = {
  canShowBoostAction: boolean;
  canShowBoostMessagesTab: boolean;
  resolvedStandard: MetaBoost['standard'] | null;
  resolvedMetaBoost: MetaBoost | null;
  mbrssMessagesScope: MbrssMessagesScope | null;
};

const listHasKnownBoostRail = (
  blocks: readonly BoostEligibilityValueBlock[] | null | undefined
): boolean => (blocks ?? []).some((block) => isKnownBoostRailKey(boostRailKey(block)));

/**
 * The boost action shows when the effective value list has a known payment rail,
 * or when the channel has any value row and a MetaBoost standard of `mbrss-v1` or `mb-v1`.
 * The effective list is `itemValues` when that array is non-empty, and the channel
 * value rows otherwise.
 * The public message list still requires `mbrss-v1`.
 * A rail this app does not support still shows Boost, so the listener can see the show accepts payment.
 */
export const getBoostEligibilityForContent = ({
  channel,
  item = null,
  itemGuid = null,
  itemValues = null,
}: BoostEligibilityInput): BoostEligibility => {
  const resolvedMetaBoost = resolveMetaBoostFromApiValueMetadata(
    channel?.channel_meta_boost ?? null
  );
  const resolvedStandard = resolvedMetaBoost?.metaBoost.standard ?? null;
  const hasMbrssV1MetaBoost = resolvedStandard === 'mbrss-v1';
  const itemList = itemValues ?? [];
  const channelList = channel?.channel_values ?? [];
  const effectiveList = itemList.length > 0 ? itemList : channelList;
  const hasKnownBoostRail = listHasKnownBoostRail(effectiveList);
  const hasChannelValueRow = channelList.length > 0;
  const hasSupportedMetaBoost = resolvedStandard === 'mbrss-v1' || resolvedStandard === 'mb-v1';
  const resolvedItemGuid = item?.guid ?? itemGuid;
  const mbrssMessagesScope: MbrssMessagesScope | null =
    hasMbrssV1MetaBoost === false
      ? null
      : resolvedItemGuid === null || resolvedItemGuid === undefined || resolvedItemGuid === ''
        ? channel?.podcast_guid
          ? { type: 'channel', podcastGuid: channel.podcast_guid }
          : null
        : { type: 'item', itemGuid: resolvedItemGuid };

  return {
    canShowBoostAction: hasKnownBoostRail || (hasChannelValueRow && hasSupportedMetaBoost),
    canShowBoostMessagesTab: mbrssMessagesScope !== null,
    resolvedStandard,
    resolvedMetaBoost: resolvedMetaBoost?.metaBoost ?? null,
    mbrssMessagesScope,
  };
};
