import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { getAuthenticatedUser, sendMembershipExpired } from '@api/lib/auth/index.js';
import type { Request, Response } from 'express';

import { hasValidMembership } from '@podverse/helpers';
import { AccountService, QueuePlaybackCreateRequiresMembershipError } from '@podverse/orm';

/**
 * Now-playing and replay routes skip the membership gate, so a lapsed session can keep updating
 * rows already on its queue. Inserting a row through those routes still needs a valid membership.
 */
export async function queuePlaybackAllowsCreate(req: Request): Promise<boolean> {
  const account = await new AccountService().get(getAuthenticatedUser(req).id, {
    relations: { account_membership_status: true },
  });
  if (!account) {
    throw new Error('Account not found.');
  }
  return hasValidMembership(account.account_membership_status);
}

/** A refused insert answers with the membership 403. Any other error is a server error. */
export function handleQueuePlaybackError(res: Response, error: unknown): void {
  if (error instanceof QueuePlaybackCreateRequiresMembershipError) {
    sendMembershipExpired(res);
    return;
  }
  handleGenericErrorResponse(res, error);
}
