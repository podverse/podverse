import { eq } from 'drizzle-orm';

import { deriveMembershipState, evaluateFeatureAccess } from '@podverse/helpers';
import type { DTOAccount } from '@podverse/helpers/dto';
import { parseAccessDenialReason } from '@podverse/helpers-requests';

import { requestWithMobileAuthRefresh } from '../../auth/authRequestWithRefresh';
import { fetchAccountAddByRssFeedLimit } from '../../lib/addByRss/feedLimit';
import { homeFeedRefresh } from '../../lib/home/homeFeedRefresh';
import { getDb, initializeDatabase, safeJsonParse, schema } from '../db';
import { addByRssCredentialStore } from './addByRssCredentialStore';
import type { AddByRssLoginSettleMarker } from './addByRssDevicePath';
import {
  addByRssFeedUrlKey,
  classifySignupCarryFollowError,
  mergeAddByRssLoginSettleMarker,
  parseAddByRssLoginSettleMarker,
  planAddByRssSignupCarry,
  planSignInOwnership,
  signedOutFeedUrlsToUpload,
} from './addByRssDevicePath';
import { addByRssPromotion } from './addByRssPromotion';
import { addByRssRepository } from './addByRssRepository';
import { syncEventLogRepository } from './syncEventLogRepository';
import type { MobileAuthRequestContext } from './types';

const LOGIN_SETTLE_KEY = 'add_by_rss.login_settle';

const readMarker = async (): Promise<AddByRssLoginSettleMarker | null> => {
  await initializeDatabase();
  const rows = await getDb()
    .select({ value: schema.kvMeta.value })
    .from(schema.kvMeta)
    .where(eq(schema.kvMeta.key, LOGIN_SETTLE_KEY))
    .limit(1);
  const raw = rows[0]?.value;
  if (raw === null || raw === undefined) {
    return null;
  }
  return parseAddByRssLoginSettleMarker(safeJsonParse<unknown>(raw));
};

const clearMarker = async (): Promise<void> => {
  await initializeDatabase();
  await getDb().delete(schema.kvMeta).where(eq(schema.kvMeta.key, LOGIN_SETTLE_KEY));
};

/** Remember this login so the next Add by RSS refresh can settle the phone's feeds. */
export const writeAddByRssLoginSettle = async (next: AddByRssLoginSettleMarker): Promise<void> => {
  await initializeDatabase();
  const merged = mergeAddByRssLoginSettleMarker(await readMarker(), next);
  const value = JSON.stringify(merged);
  const updatedAt = Date.now();
  await getDb()
    .insert(schema.kvMeta)
    .values({ key: LOGIN_SETTLE_KEY, updatedAt, value })
    .onConflictDoUpdate({
      target: schema.kvMeta.key,
      set: { updatedAt, value },
    });
};

const afterSessionFeedsChanged = (): void => {
  homeFeedRefresh.notify();
  void import('../nativeCache/carCacheReproject')
    .then(({ reprojectLibraryIndex }) => reprojectLibraryIndex())
    .catch(() => undefined);
};

const appendCarryStoppedLog = async (error: unknown): Promise<void> => {
  await syncEventLogRepository.append({
    details: {},
    errorCode:
      parseAccessDenialReason(error) === 'limit_reached'
        ? 'add_by_rss_feed_limit_reached'
        : 'add_by_rss_membership_required',
    jobKind: 'add-by-rss-refresh',
    message: null,
    occurredAt: Date.now(),
    outcome: 'skipped',
  });
};

/**
 * Upload the feed URLs a caller passes, and only those that are still the signed-out user's.
 * An existing account's sign-in does not upload signed-out feeds. A feed this account keeps only
 * on the phone is not one of them.
 *
 * When the account cannot save Add by RSS on the server, nothing is uploaded and no request is
 * made. Saved feeds then move or copy their signed-out credentials, and they stop being the
 * signed-out user's. A membership denial stops after the feeds already saved.
 */
export const saveSignedOutAddByRssFeedsToAccount = async (
  context: MobileAuthRequestContext,
  account: DTOAccount,
  feedUrls: readonly string[],
  credentials: 'copy' | 'move'
): Promise<{ saved: string[]; stopped: boolean }> => {
  if (!evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed) {
    return { saved: [], stopped: false };
  }

  const [ownershipRows, signedOutFeeds] = await Promise.all([
    addByRssRepository.listFollowedOwnership(),
    addByRssRepository.listSignedOutFollowedFeeds(),
  ]);
  const uploadUrls = signedOutFeedUrlsToUpload({ feedUrls, rows: ownershipRows });
  const ownershipByKey = new Map(
    ownershipRows.map((row) => [addByRssFeedUrlKey(row.feedUrl), row])
  );
  const feedsByKey = new Map(
    signedOutFeeds.map((feed) => [addByRssFeedUrlKey(feed.feedUrl), feed])
  );

  const saved: string[] = [];
  let stopped = false;
  try {
    for (const feedUrl of uploadUrls) {
      const storedUrl = ownershipByKey.get(addByRssFeedUrlKey(feedUrl))?.feedUrl ?? feedUrl;
      const feed = feedsByKey.get(addByRssFeedUrlKey(feedUrl));
      try {
        const followed = await requestWithMobileAuthRefresh(context, (api) =>
          api.reqAccountFollowAddByRSSChannel({
            feed_url: storedUrl,
            image_url: null,
            title: feed?.title ?? storedUrl,
            ...(feed?.requiresCredentials === true ? { requires_credentials: true } : {}),
          })
        );
        if (followed.directory_channel !== null) {
          try {
            await addByRssPromotion.promoteFollowedDirectoryChannel({
              channel: followed.directory_channel,
              context,
              feedUrl: storedUrl,
            });
          } catch (error) {
            console.warn('[add-by-rss] directory promotion failed', { error, feedCount: 1 });
          }
        }
        saved.push(storedUrl);
      } catch (error) {
        const outcome = classifySignupCarryFollowError(error);
        if (outcome === 'skip') {
          continue;
        }
        if (outcome === 'stop') {
          await appendCarryStoppedLog(error);
          stopped = true;
          break;
        }
        throw error;
      }
    }
  } finally {
    if (saved.length > 0) {
      if (credentials === 'move') {
        await addByRssCredentialStore.settleSignedOutCredentialsAtSignUp({
          accountIdText: account.id_text,
          removedFeedUrls: [],
          savedFeedUrls: saved,
        });
      } else {
        await addByRssCredentialStore.copySignedOutCredentialsAtSignIn({
          accountIdText: account.id_text,
          feedUrls: saved,
        });
      }
      await addByRssRepository.setSignedOutOwned(saved, false);
    }
  }
  return { saved, stopped };
};

/**
 * Save the signed-out user's feeds onto a new account, oldest follow first, up to the account's
 * limit. Feeds past that limit that were followed at or before the account was created are
 * removed from the phone. A feed followed after sign-up stays the signed-out user's.
 */
const carrySignedOutFeedsIntoNewAccount = async (
  context: MobileAuthRequestContext,
  account: DTOAccount,
  signedUpAtMs: number | null
): Promise<'done' | 'retry'> => {
  if (!evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed) {
    return 'done';
  }

  let limit: number | null;
  try {
    limit = await fetchAccountAddByRssFeedLimit(context);
  } catch {
    return 'retry';
  }
  if (limit === null) {
    return 'retry';
  }

  const feeds = await addByRssRepository.listSignedOutFollowedFeeds();
  const { remove, save } = planAddByRssSignupCarry({ feeds, limit, signedUpAtMs });

  if (remove.length > 0) {
    await addByRssCredentialStore.settleSignedOutCredentialsAtSignUp({
      accountIdText: account.id_text,
      removedFeedUrls: remove,
      savedFeedUrls: [],
    });
    for (const feedUrl of remove) {
      await addByRssRepository.removeFeedAndDownloads(feedUrl);
    }
  }

  await saveSignedOutAddByRssFeedsToAccount(context, account, save, 'move');
  return 'done';
};

/**
 * Runs once after each login, from the next Add by RSS refresh. It settles which rows on the
 * phone belong to the account and which to the signed-out user, copying the signed-out username
 * and password of a feed that becomes the account's unless the account holds one here. After a
 * sign-up on this phone it carries the signed-out user's feeds into the new account.
 */
export const runAddByRssLoginSettle = async (
  context: MobileAuthRequestContext,
  account: DTOAccount
): Promise<void> => {
  const marker = await readMarker();
  if (marker === null) {
    return;
  }
  if (marker.accountIdText !== account.id_text) {
    await clearMarker();
    return;
  }

  const startedAtMs = Date.now();
  const follows = await requestWithMobileAuthRefresh(context, (api) =>
    api.reqAccountGetFollowedAddByRSSChannels({ account_id_text: account.id_text })
  );
  const ownershipRows = await addByRssRepository.listFollowedOwnership();
  const { claim, release } = planSignInOwnership({
    accountFeedUrls: follows.map((follow) => follow.feed_url),
    rows: ownershipRows.map((row) => ({
      feedUrl: row.feedUrl,
      followedAtMs: row.followedAtMs,
      ownerAccountIdText: row.ownerAccountIdText,
      signedOutOwned: row.signedOutOwned,
    })),
    startedAtMs,
  });

  if (claim.length > 0) {
    await addByRssCredentialStore.copySignedOutCredentialsAtSignIn({
      accountIdText: account.id_text,
      feedUrls: claim,
    });
  }
  await addByRssRepository.setSignedOutOwned(claim, false);
  await addByRssRepository.setSignedOutOwned(release, true);

  if (marker.signup) {
    const carried = await carrySignedOutFeedsIntoNewAccount(context, account, marker.signedUpAtMs);
    if (carried === 'retry') {
      afterSessionFeedsChanged();
      return;
    }
  }

  await clearMarker();
  afterSessionFeedsChanged();
};
