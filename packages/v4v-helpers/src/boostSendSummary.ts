export type BoostSendRowPhase = 'failed' | 'paying' | 'success';

export type BoostSendSummaryOutcome = 'failure' | 'partial' | 'success';

export type BoostSendSummaryRow = {
  amountSats: number;
  id: string;
  phase: BoostSendRowPhase | undefined;
};

export type BoostSendSummary = {
  failedIds: string[];
  outcome: BoostSendSummaryOutcome;
  sentSats: number;
  succeeded: number;
  total: number;
};

/**
 * Group outcome after every recipient has settled. Null while any row is still paying
 * or has no status yet, so a retry can keep the previous counts on screen.
 */
export const boostSendSummary = (rows: readonly BoostSendSummaryRow[]): BoostSendSummary | null => {
  if (rows.length === 0) {
    return null;
  }
  if (rows.some((row) => row.phase !== 'failed' && row.phase !== 'success')) {
    return null;
  }
  const succeededRows = rows.filter((row) => row.phase === 'success');
  const failedIds = rows.filter((row) => row.phase === 'failed').map((row) => row.id);
  const outcome: BoostSendSummaryOutcome =
    failedIds.length === 0 ? 'success' : succeededRows.length === 0 ? 'failure' : 'partial';
  return {
    failedIds,
    outcome,
    sentSats: succeededRows.reduce((sum, row) => sum + row.amountSats, 0),
    succeeded: succeededRows.length,
    total: rows.length,
  };
};

/** Failed ids only. A single-row retry is included only when that row is still failed. */
export const boostRetryRecipientIds = (failedIds: readonly string[], onlyId?: string): string[] => {
  if (onlyId === undefined) {
    return [...failedIds];
  }
  return failedIds.includes(onlyId) ? [onlyId] : [];
};

export type BoostRetrySendPlan = {
  recipientIds: string[];
  skipMessagePost: boolean;
};

/**
 * Retry pays only still-failed rows. A MetaBoost message that already posted is not posted again.
 */
export const boostRetrySendPlan = (
  failedIds: readonly string[],
  messageAlreadyPosted: boolean,
  onlyId?: string
): BoostRetrySendPlan => ({
  recipientIds: boostRetryRecipientIds(failedIds, onlyId),
  skipMessagePost: messageAlreadyPosted,
});
