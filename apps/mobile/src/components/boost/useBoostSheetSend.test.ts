import { describe, expect, it } from 'vitest';

import { largeBoostSendPhase } from '../../lib/boost/mobileBoostRecipients';

type LargeBoostAction = 'cancel' | 'confirm' | 'submit';

/**
 * The sheet's submit, cancel, and confirm, limited to the confirmation gate.
 * `pay` is the branch that may call the wallet. Cancel never enters it.
 * Confirm enters it once; a second confirm finds the prompt already closed.
 */
const runLargeBoostActions = (
  rail: string,
  amountText: string,
  actions: readonly LargeBoostAction[]
): { pays: number; promptOpen: boolean } => {
  let promptOpen = false;
  let confirmed = false;
  let pays = 0;
  for (const action of actions) {
    if (action === 'cancel') {
      promptOpen = false;
      confirmed = false;
      continue;
    }
    if (action === 'confirm') {
      if (!promptOpen) {
        continue;
      }
      promptOpen = false;
      confirmed = true;
    }
    const phase = largeBoostSendPhase({ amountText, confirmed, promptOpen, rail });
    confirmed = false;
    if (phase === 'prompt') {
      promptOpen = true;
      continue;
    }
    if (phase === 'pay') {
      pays += 1;
      promptOpen = false;
    }
  }
  return { pays, promptOpen };
};

describe('useBoostSheetSend large boost gate', () => {
  it('pays a lightning amount below 10000 without a prompt', () => {
    expect(runLargeBoostActions('lightning', '9999', ['submit'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
  });

  it('prompts at or above 10000, cancel never pays, and confirm pays once', () => {
    expect(runLargeBoostActions('lightning', '10000', ['submit'])).toEqual({
      pays: 0,
      promptOpen: true,
    });
    expect(runLargeBoostActions('lightning', '10000', ['submit', 'cancel'])).toEqual({
      pays: 0,
      promptOpen: false,
    });
    expect(runLargeBoostActions('lightning', '10001', ['submit', 'confirm'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
    expect(runLargeBoostActions('lightning', '10000', ['submit', 'confirm', 'confirm'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
  });

  it('does not prompt another rail', () => {
    expect(runLargeBoostActions('paypal_send', '10000', ['submit'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
    expect(runLargeBoostActions('ethereum', '10000', ['submit'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
    expect(runLargeBoostActions('usd', '25000', ['submit'])).toEqual({
      pays: 1,
      promptOpen: false,
    });
  });
});
