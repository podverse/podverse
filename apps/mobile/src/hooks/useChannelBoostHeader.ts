import { useCallback, useEffect, useRef } from 'react';

import type { DTOChannel } from '@podverse/helpers';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import type { BoostSheetTarget } from '../components/boost/BoostSheet';
import { persistRememberedChannelBoostAction } from '../data/repositories/channelActionChromeRepository';
import { resolveInitialCanShowBoostAction } from '../lib/channelActionChrome';

type OpenChannelBoost = (target: BoostSheetTarget) => void;

const channelCanShowBoostAction = (channel: DTOChannel): boolean =>
  channel.can_show_boost_action ?? getBoostEligibilityForContent({ channel }).canShowBoostAction;

/**
 * Header Boost visibility for a channel screen. The first frame uses the navigate preview or
 * the device cache. Opening Boost waits until the full channel DTO is loaded.
 */
export const useChannelBoostHeader = (
  channel: DTOChannel | null,
  channelIdText: string,
  openBoost: OpenChannelBoost,
  previewCanShowBoostAction?: boolean
): { canShowBoost: boolean; onBoostPress: () => void } => {
  const pendingOpenRef = useRef(false);
  const loadedCanShow = channel === null ? null : channelCanShowBoostAction(channel);
  const canShowBoost =
    loadedCanShow ?? resolveInitialCanShowBoostAction(channelIdText, previewCanShowBoostAction);

  useEffect(() => {
    pendingOpenRef.current = false;
  }, [channelIdText]);

  useEffect(() => {
    if (channel === null) {
      return;
    }
    persistRememberedChannelBoostAction({
      can_show_boost_action: channelCanShowBoostAction(channel),
      id_text: channel.id_text,
    });
    if (!pendingOpenRef.current) {
      return;
    }
    pendingOpenRef.current = false;
    if (channelCanShowBoostAction(channel)) {
      openBoost({ addByRss: null, channel, item: null });
    }
  }, [channel, openBoost]);

  const onBoostPress = useCallback(() => {
    if (channel !== null) {
      openBoost({ addByRss: null, channel, item: null });
      return;
    }
    pendingOpenRef.current = true;
  }, [channel, openBoost]);

  return { canShowBoost, onBoostPress };
};
