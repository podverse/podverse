import { useCallback, useEffect, useRef } from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import type { BoostSheetTarget } from '../components/boost/BoostSheet';
import { persistRememberedChannelBoostAction } from '../data/repositories/channelActionChromeRepository';
import { resolveInitialItemCanShowBoostAction } from '../lib/itemBoostActionChrome';
import { rememberItemBoostActionFromDto } from '../lib/rememberItemBoostAction';

type OpenItemBoost = (target: BoostSheetTarget) => void;

const itemCanShowBoostAction = (channel: DTOChannel, item: DTOItem): boolean =>
  item.can_show_boost_action ??
  getBoostEligibilityForContent({
    channel,
    item,
    itemValues: item.item_values,
  }).canShowBoostAction;

/**
 * Header Boost visibility for an item screen. The first frame uses the navigate preview or
 * the device cache. Opening Boost waits until the full channel and item DTOs are loaded.
 */
export const useItemBoostHeader = (
  channel: DTOChannel | null,
  item: DTOItem | null,
  itemIdText: string,
  openBoost: OpenItemBoost,
  previewCanShowBoostAction?: boolean
): { canShowBoost: boolean; onBoostPress: () => void } => {
  const pendingOpenRef = useRef(false);
  const loadedCanShow =
    channel === null || item === null ? null : itemCanShowBoostAction(channel, item);
  const canShowBoost =
    loadedCanShow ?? resolveInitialItemCanShowBoostAction(itemIdText, previewCanShowBoostAction);

  useEffect(() => {
    pendingOpenRef.current = false;
  }, [itemIdText]);

  useEffect(() => {
    if (channel === null || item === null) {
      return;
    }
    rememberItemBoostActionFromDto({
      can_show_boost_action: itemCanShowBoostAction(channel, item),
      channel,
      id_text: item.id_text,
    });
    persistRememberedChannelBoostAction({
      can_show_boost_action:
        channel.can_show_boost_action ??
        getBoostEligibilityForContent({ channel }).canShowBoostAction,
      id_text: channel.id_text,
    });
    if (!pendingOpenRef.current) {
      return;
    }
    pendingOpenRef.current = false;
    if (itemCanShowBoostAction(channel, item)) {
      openBoost({ addByRss: null, channel, item });
    }
  }, [channel, item, openBoost]);

  const onBoostPress = useCallback(() => {
    if (channel !== null && item !== null) {
      openBoost({ addByRss: null, channel, item });
      return;
    }
    pendingOpenRef.current = true;
  }, [channel, item, openBoost]);

  return { canShowBoost, onBoostPress };
};
