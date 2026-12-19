import { beforeEach, describe, expect, it } from 'vitest';

import { getChannelActionChrome, resetChannelActionChromeForTests } from './channelActionChrome';
import {
  rememberChannelBoostActionFromUnknown,
  rememberChannelsBoostActionFromDtos,
} from './rememberChannelBoostAction';

describe('rememberChannelBoostAction', () => {
  beforeEach(() => {
    resetChannelActionChromeForTests();
  });

  it('stores an explicit list flag for first-paint reads', () => {
    expect(
      rememberChannelsBoostActionFromDtos([
        { can_show_boost_action: true, id_text: 'show-1' },
        { can_show_boost_action: false, id_text: 'show-2' },
      ])
    ).toBe(true);
    expect(getChannelActionChrome('show-1')?.canShowBoostAction).toBe(true);
    expect(getChannelActionChrome('show-2')?.canShowBoostAction).toBe(false);
  });

  it('ignores a payload that has not learned the flag yet', () => {
    expect(rememberChannelBoostActionFromUnknown({ id_text: 'show-1' })).toBe(false);
    expect(getChannelActionChrome('show-1')).toBeNull();
  });
});
