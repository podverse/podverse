import { beforeEach, describe, expect, it } from 'vitest';

import { getChannelActionChrome, resetChannelActionChromeForTests } from './channelActionChrome';
import {
  getItemCanShowBoostAction,
  resetItemBoostActionChromeForTests,
} from './itemBoostActionChrome';
import {
  rememberItemBoostActionFromUnknown,
  rememberItemsBoostActionFromDtos,
} from './rememberItemBoostAction';

describe('rememberItemBoostAction', () => {
  beforeEach(() => {
    resetChannelActionChromeForTests();
    resetItemBoostActionChromeForTests();
  });

  it('stores an explicit list flag for first-paint reads', () => {
    expect(
      rememberItemsBoostActionFromDtos([
        { can_show_boost_action: true, id_text: 'ep-1' },
        { can_show_boost_action: false, id_text: 'ep-2' },
      ])
    ).toBe(true);
    expect(getItemCanShowBoostAction('ep-1')).toBe(true);
    expect(getItemCanShowBoostAction('ep-2')).toBe(false);
  });

  it('ignores a payload that has not learned the flag yet', () => {
    expect(rememberItemBoostActionFromUnknown({ id_text: 'ep-1' })).toBe(false);
    expect(getItemCanShowBoostAction('ep-1')).toBeNull();
  });

  it('also records a nested channel flag', () => {
    expect(
      rememberItemBoostActionFromUnknown({
        can_show_boost_action: true,
        channel: { can_show_boost_action: true, id_text: 'show-1' },
        id_text: 'ep-1',
      })
    ).toBe(true);
    expect(getChannelActionChrome('show-1')?.canShowBoostAction).toBe(true);
  });
});
