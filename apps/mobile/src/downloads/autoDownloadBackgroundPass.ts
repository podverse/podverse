import { AppState } from 'react-native';

import { createBackgroundAuthDeps } from '../auth/backgroundAuthDeps';
import { accountRepository } from '../data/repositories/accountRepository';
import { addByRssCredentialStore } from '../data/repositories/addByRssCredentialStore';
import { addByRssRepository } from '../data/repositories/addByRssRepository';
import { autoDownloadRepository } from '../data/repositories/autoDownloadRepository';
import { channelItemsRepository } from '../data/repositories/channelItemsRepository';
import { syncDirectoryChannelOrDropGone } from '../data/repositories/directoryChannelGone';
import type { MobileAuthRequestContext } from '../data/repositories/types';
import { resolveAddByRssParsePath } from '../lib/addByRss/parsePath';
import {
  enabledAddByRssAutoDownloadFeedUrls,
  selectAddByRssBackgroundAutoDownloadFeedUrls,
} from './autoDownloadAddByRssBackground';
import { runAutoDownloadEvaluate } from './autoDownloadEvaluate';

/** Stale directory refreshes per background-fetch wake. The foreground queue does the rest. */
const BACKGROUND_REFRESH_CAP = 5;

const signedOutBackgroundContext = (): MobileAuthRequestContext => ({
  accessToken: null,
  clearSession: async () => undefined,
  refreshToken: null,
  setTokens: async () => undefined,
});

const refreshAddByRssFeedsForBackground = async (
  auth: MobileAuthRequestContext | null
): Promise<void> => {
  const enabled = await autoDownloadRepository.listEnabled();
  const enabledFeedUrls = enabledAddByRssAutoDownloadFeedUrls(enabled);
  if (enabledFeedUrls.length === 0) {
    return;
  }

  const entries = await addByRssRepository.listDeviceRefreshEntries();
  const feedUrls = selectAddByRssBackgroundAutoDownloadFeedUrls({
    enabledFeedUrls,
    entries,
    nowMs: Date.now(),
  });
  if (feedUrls.length === 0) {
    return;
  }

  const account = await accountRepository.getSnapshot();
  const parsePath = resolveAddByRssParsePath(account, {
    isAuthenticated: auth !== null,
  });
  const context = auth ?? signedOutBackgroundContext();

  for (const feedUrl of feedUrls) {
    try {
      if (parsePath === 'device') {
        await addByRssRepository.refreshFeedOnDevice(context, feedUrl);
        continue;
      }
      if (auth === null) {
        continue;
      }
      const credentials = await addByRssCredentialStore.getForCurrentAccount(feedUrl);
      await addByRssRepository.parseNow(auth, feedUrl, credentials);
    } catch (error: unknown) {
      console.warn(`[auto-download] background Add by RSS refresh failed for ${feedUrl}`, error);
    }
  }
};

/**
 * Refresh a small set of directory channels, then a few stale Add by RSS feeds, then evaluate.
 * A silent push refreshes only the named directory channel and enqueues only the named items.
 * A periodic fetch refreshes a few stale windows and runs one capped catch-up. Skipped when the
 * app is already in the foreground, because that visit's sync owns the catch-up.
 */
export const runAutoDownloadBackgroundPass = async (params?: {
  channelIdTexts?: readonly string[];
  pushItemIdTexts?: ReadonlySet<string>;
}): Promise<void> => {
  const isPush = params?.pushItemIdTexts !== undefined && params.pushItemIdTexts.size > 0;
  if (!isPush && AppState.currentState === 'active') {
    return;
  }

  const enabled = await autoDownloadRepository.listEnabled();
  const directory = enabled.filter((row) => row.source === 'directory');
  const named = params?.channelIdTexts;

  let refreshIds: string[];
  if (named !== undefined && named.length > 0) {
    const namedSet = new Set(named);
    refreshIds = directory
      .filter((row) => namedSet.has(row.channelIdText))
      .map((row) => row.channelIdText);
  } else {
    const stale = await channelItemsRepository.selectStaleChannels(
      directory.map((row) => row.channelIdText)
    );
    refreshIds = stale.slice(0, BACKGROUND_REFRESH_CAP).map((window) => window.channelIdText);
  }

  const auth = await createBackgroundAuthDeps();
  if (auth !== null) {
    for (const channelIdText of refreshIds) {
      try {
        await syncDirectoryChannelOrDropGone(auth, channelIdText);
      } catch (error: unknown) {
        console.warn(
          `[auto-download] background channel refresh failed for ${channelIdText}`,
          error
        );
      }
    }
  }

  if (isPush && params?.pushItemIdTexts !== undefined) {
    await runAutoDownloadEvaluate({
      ...(named !== undefined ? { channelIdTexts: named } : {}),
      mode: 'incremental',
      pushItemIdTexts: params.pushItemIdTexts,
    });
    return;
  }

  await refreshAddByRssFeedsForBackground(auth);

  await runAutoDownloadEvaluate({
    mode: 'catch_up',
  });
};
