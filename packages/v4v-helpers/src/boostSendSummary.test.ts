import { describe, expect, it } from 'vitest';

import {
  boostRetryRecipientIds,
  boostRetrySendPlan,
  boostSendSummary,
} from './boostSendSummary.js';

const row = (
  id: string,
  phase: 'failed' | 'paying' | 'success' | undefined,
  amountSats: number
) => {
  return { amountSats, id, phase };
};

describe('boostSendSummary', () => {
  it('reports success only when every recipient succeeded', () => {
    expect(boostSendSummary([row('a', 'success', 1700), row('b', 'success', 1100)])).toEqual({
      failedIds: [],
      outcome: 'success',
      sentSats: 2800,
      succeeded: 2,
      total: 2,
    });
  });

  it('reports partial success and the sats of the rows that succeeded', () => {
    expect(
      boostSendSummary([
        row('a', 'success', 1700),
        row('b', 'failed', 1100),
        row('c', 'success', 800),
        row('d', 'failed', 400),
      ])
    ).toEqual({
      failedIds: ['b', 'd'],
      outcome: 'partial',
      sentSats: 2500,
      succeeded: 2,
      total: 4,
    });
  });

  it('reports failure when every recipient failed', () => {
    expect(boostSendSummary([row('a', 'failed', 1700), row('b', 'failed', 1100)])).toEqual({
      failedIds: ['a', 'b'],
      outcome: 'failure',
      sentSats: 0,
      succeeded: 0,
      total: 2,
    });
  });

  it('updates a partial tally after one failed retry succeeds', () => {
    const afterFirst = boostSendSummary([
      row('a', 'success', 1700),
      row('b', 'failed', 1100),
      row('c', 'success', 800),
      row('d', 'failed', 400),
    ]);
    expect(afterFirst?.succeeded).toBe(2);
    expect(
      boostSendSummary([
        row('a', 'success', 1700),
        row('b', 'success', 1100),
        row('c', 'success', 800),
        row('d', 'failed', 400),
      ])
    ).toEqual({
      failedIds: ['d'],
      outcome: 'partial',
      sentSats: 3600,
      succeeded: 3,
      total: 4,
    });
  });

  it('promotes a partial result to success when the last failure succeeds', () => {
    expect(
      boostSendSummary([
        row('a', 'success', 1700),
        row('b', 'success', 1100),
        row('c', 'success', 800),
        row('d', 'success', 400),
      ])
    ).toEqual({
      failedIds: [],
      outcome: 'success',
      sentSats: 4000,
      succeeded: 4,
      total: 4,
    });
  });

  it('returns null while a retry is still paying', () => {
    expect(boostSendSummary([row('a', 'success', 1700), row('b', 'paying', 1100)])).toBeNull();
  });
});

describe('boostRetryRecipientIds', () => {
  it('retries every failed id and leaves succeeded rows out', () => {
    expect(boostRetryRecipientIds(['b', 'd'])).toEqual(['b', 'd']);
  });

  it('retries one failed id and ignores an id that already succeeded', () => {
    expect(boostRetryRecipientIds(['b', 'd'], 'b')).toEqual(['b']);
    expect(boostRetryRecipientIds(['b', 'd'], 'a')).toEqual([]);
  });
});

describe('boostRetrySendPlan', () => {
  it('retries only failed rows and skips a message that already posted', () => {
    expect(boostRetrySendPlan(['b', 'd'], true)).toEqual({
      recipientIds: ['b', 'd'],
      skipMessagePost: true,
    });
    expect(boostRetrySendPlan(['b', 'd'], false, 'a')).toEqual({
      recipientIds: [],
      skipMessagePost: false,
    });
  });
});
