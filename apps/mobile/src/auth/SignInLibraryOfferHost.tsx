import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

import { deriveMembershipState, evaluateFeatureAccess } from '@podverse/helpers';
import type { DTOAccount } from '@podverse/helpers/dto';

import { addByRssFeedUrlKey } from '../data/repositories/addByRssDevicePath';
import { addByRssRepository } from '../data/repositories/addByRssRepository';
import { subscriptionsRepository } from '../data/repositories/subscriptionsRepository';
import { hasPendingSignupMerge } from '../data/repositories/subscriptionsSignupMarker';
import type { MobileAuthRequestContext } from '../data/repositories/types';
import { useSync } from '../sync/SyncProvider';
import {
  isAccountConsentSettled,
  subscribeAccountConsentSettled,
} from '../terms/accountConsentSettled';
import { useAuth } from './AuthProvider';
import { requestWithMobileAuthRefresh } from './authRequestWithRefresh';
import { clearSignInOfferHold, hasPendingSignInOffer } from './signInOfferHold';

export type SignInOfferDirectoryRow = {
  idText: string;
  title: string;
};

export type SignInOfferFeedRow = {
  feedUrl: string;
  title: string;
  urlKey: string;
};

export type SignInOfferDraft =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      addByRssAllowed: boolean;
      alreadyFollowed: number;
      directoryRows: SignInOfferDirectoryRow[];
      feedRows: SignInOfferFeedRow[];
      status: 'ready';
    };

let draft: SignInOfferDraft = { status: 'loading' };
let draftGeneration = 0;
const draftListeners = new Set<() => void>();

export function readSignInOfferDraft(): SignInOfferDraft {
  return draft;
}

export function readSignInOfferDraftGeneration(): number {
  return draftGeneration;
}

export function subscribeSignInOfferDraft(listener: () => void): () => void {
  draftListeners.add(listener);
  return () => {
    draftListeners.delete(listener);
  };
}

export function publishSignInOfferDraft(next: SignInOfferDraft): void {
  draft = next;
  draftGeneration += 1;
  for (const listener of draftListeners) {
    listener();
  }
}

function resetSignInOfferDraft(): void {
  publishSignInOfferDraft({ status: 'loading' });
}

async function followedPersonCount(context: MobileAuthRequestContext): Promise<number> {
  const response = await requestWithMobileAuthRefresh(context, (api) =>
    api.reqPersonListSubscribed({ limit: 1, q: '' })
  );
  const count = response.meta.count;
  if (!Number.isFinite(count)) {
    throw new Error('Followed person count is missing');
  }
  return count;
}

async function directoryRowsToOffer(
  context: MobileAuthRequestContext
): Promise<SignInOfferDirectoryRow[]> {
  const accountIds = new Set<string>();
  let page = 1;
  for (;;) {
    const result = await subscriptionsRepository.fetchDirectoryPage(context, page);
    for (const entry of result.entries) {
      accountIds.add(entry.idText);
    }
    if (result.nextPage === null || result.nextPage <= page) {
      break;
    }
    page = result.nextPage;
  }

  const local = await subscriptionsRepository.listDirectoryForExport();
  const rows: SignInOfferDirectoryRow[] = [];
  for (const entry of local) {
    if (!accountIds.has(entry.idText)) {
      rows.push({ idText: entry.idText, title: entry.title });
    }
  }
  return rows;
}

async function feedRowsToOffer(account: DTOAccount): Promise<SignInOfferFeedRow[]> {
  const accountKeys = new Set(
    (account.account_following_add_by_rss_channels ?? []).map((channel) =>
      addByRssFeedUrlKey(channel.feed_url)
    )
  );
  const feeds = await addByRssRepository.listSignedOutFollowedFeeds();
  const rows: SignInOfferFeedRow[] = [];
  for (const feed of feeds) {
    const urlKey = addByRssFeedUrlKey(feed.feedUrl);
    if (accountKeys.has(urlKey)) {
      continue;
    }
    const trimmed = feed.title?.trim() ?? '';
    rows.push({
      feedUrl: feed.feedUrl,
      title: trimmed.length > 0 ? trimmed : feed.feedUrl,
      urlKey,
    });
  }
  return rows;
}

function alreadyFollowedCount(account: DTOAccount, personCount: number): number {
  return (
    (account.account_following_channels?.length ?? 0) +
    (account.account_following_playlists?.length ?? 0) +
    (account.account_following_accounts?.length ?? 0) +
    personCount
  );
}

export async function loadSignInOfferDraft(
  account: DTOAccount,
  context: MobileAuthRequestContext
): Promise<Exclude<SignInOfferDraft, { status: 'loading' }>> {
  try {
    const [directoryRows, personCount] = await Promise.all([
      directoryRowsToOffer(context),
      followedPersonCount(context),
    ]);
    const addByRssAllowed = evaluateFeatureAccess(
      'add_by_rss_add',
      deriveMembershipState(account)
    ).allowed;
    const feedRows = addByRssAllowed ? await feedRowsToOffer(account) : [];
    return {
      addByRssAllowed,
      alreadyFollowed: alreadyFollowedCount(account, personCount),
      directoryRows,
      feedRows,
      status: 'ready',
    };
  } catch {
    return { status: 'error' };
  }
}

export async function finishSignInOffer(
  requestSync: (trigger: 'pull-to-refresh') => void,
  leave: () => void
): Promise<void> {
  await clearSignInOfferHold();
  requestSync('pull-to-refresh');
  leave();
}

function openOfferRoute(open: () => boolean): void {
  if (open()) {
    return;
  }
  requestAnimationFrame(() => {
    open();
  });
}

/**
 * Blocks a back or pop until the screen allows the leave for its confirm navigation.
 * Each offer screen has its own guard. Replacing this screen, or leaving after Add, calls
 * `permitLeave` or `leave` first.
 */
export function useSignInOfferLeaveGuard(): {
  leave: () => void;
  permitLeave: () => void;
} {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const allowLeaveRef = useRef(false);

  useLayoutEffect(() => {
    return navigation.addListener('beforeRemove', (event) => {
      if (allowLeaveRef.current) {
        return;
      }
      event.preventDefault();
    });
  }, [navigation]);

  const permitLeave = useCallback(() => {
    allowLeaveRef.current = true;
  }, []);

  const leave = useCallback(() => {
    allowLeaveRef.current = true;
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate('MainTabs');
  }, [navigation]);

  return { leave, permitLeave };
}

/**
 * After an existing-account sign-in, offers this phone's directory subscriptions and, when the
 * account can save Add by RSS on the server, its signed-out feeds. The lists load before a
 * screen opens, so an empty library does not flash a card.
 */
export function SignInLibraryOfferHost() {
  const { accessToken, account, clearSession, refreshToken, setTokens, status } = useAuth();
  const consentSettled = useSyncExternalStore(
    subscribeAccountConsentSettled,
    isAccountConsentSettled
  );
  const { requestSync } = useSync();
  const authRef = useRef<MobileAuthRequestContext>({
    accessToken,
    clearSession,
    refreshToken,
    setTokens,
  });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const decidedRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      decidedRef.current = false;
      resetSignInOfferDraft();
      return;
    }
    if (account === null || !consentSettled || decidedRef.current) {
      return;
    }
    decidedRef.current = true;
    const runAccount = account;

    void (async () => {
      if (await hasPendingSignupMerge()) {
        return;
      }
      if (!(await hasPendingSignInOffer())) {
        return;
      }

      const loaded = await loadSignInOfferDraft(runAccount, authRef.current);
      publishSignInOfferDraft(loaded);
      const navigation = await import('../navigation');

      if (loaded.status === 'error' || loaded.directoryRows.length > 0) {
        openOfferRoute(() => navigation.navigateToSignInSubscriptionOfferScreen());
        return;
      }
      if (loaded.addByRssAllowed && loaded.feedRows.length > 0) {
        openOfferRoute(() => navigation.navigateToSignInAddByRssOfferScreen());
        return;
      }

      await clearSignInOfferHold();
      requestSync('pull-to-refresh');
    })().catch((error: unknown) => {
      console.warn('Could not open the sign-in offer', error);
      publishSignInOfferDraft({ status: 'error' });
      void import('../navigation')
        .then((navigation) => {
          openOfferRoute(() => navigation.navigateToSignInSubscriptionOfferScreen());
        })
        .catch((navigationError: unknown) => {
          console.warn('Could not open the sign-in offer', navigationError);
        });
    });
  }, [account, consentSettled, requestSync, status]);

  return null;
}
