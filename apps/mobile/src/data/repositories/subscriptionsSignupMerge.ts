import type { BulkFollowChannelsResponse } from '@podverse/helpers';

// Import directly from the request module (not the auth barrel) to avoid a cycle, mirroring
// accountRepository (AuthProvider → accountRepository → auth barrel → AuthProvider).
import { requestWithMobileAuthRefresh } from '../../auth/authRequestWithRefresh';
import { subscriptionsRepository } from './subscriptionsRepository';
import { clearSignupMergeEmail, readSignupMergeEmail } from './subscriptionsSignupMarker';
import { resolveSignupMergePlan } from './subscriptionsSignupPlan';
import type { MobileAuthRequestContext } from './types';

/**
 * Sign-up uploads every local directory channel once. An existing-account sign-in uploads only
 * the selection from the sign-in offer.
 *
 * Sign-up does not sign the user in, so the upload cannot run at sign-up itself. Sign-up records
 * the email it created and the next login claims it when the email matches. A finished upload
 * consumes the marker. A push that does not go through leaves the marker so the next login retries.
 *
 * Must run **before** `accountRepository.refresh`: that triggers `syncFromAccount`, which makes
 * the account authoritative over the local rows.
 */
export type SignupMergeOutcome =
  /** No pending sign-up on this device, a different account, or nothing local to push. */
  | { status: 'skipped' }
  /** Local subscriptions were pushed up. */
  | { status: 'merged'; response: BulkFollowChannelsResponse }
  /**
   * The push did not go through, including `follow_limit`. The marker stays, and the local
   * directory channels stay, so the upload retries on the next login.
   */
  | { status: 'blocked' };

/**
 * Push this device's local subscriptions to a freshly created account, once.
 *
 * Never throws: a failed merge must not block a login, and local subscriptions are never dropped,
 * so failure is recoverable rather than lossy.
 */
export const runSignupSubscriptionMerge = async (
  email: string,
  context: MobileAuthRequestContext
): Promise<SignupMergeOutcome> => {
  const pendingEmail = await readSignupMergeEmail();
  const localChannelIdTexts =
    pendingEmail === null ? [] : await subscriptionsRepository.listDirectoryIdTexts();
  const plan = resolveSignupMergePlan({ loginEmail: email, localChannelIdTexts, pendingEmail });

  if (plan.action === 'none') {
    return { status: 'skipped' };
  }

  if (plan.action === 'clear') {
    await clearSignupMergeEmail();
    return { status: 'skipped' };
  }

  try {
    const response = await requestWithMobileAuthRefresh(context, async (api) =>
      api.reqAccountFollowChannelsBulk({ channel_id_texts: plan.channelIdTexts })
    );
    await clearSignupMergeEmail();
    return { status: 'merged', response };
  } catch (error) {
    console.warn('[subscriptions] sign-up merge did not complete; retries on next login', error);
    return { status: 'blocked' };
  }
};
