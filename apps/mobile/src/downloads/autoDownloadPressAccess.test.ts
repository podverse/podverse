import { describe, expect, it } from 'vitest';

import { autoDownloadPressAccess } from './autoDownloadPressAccess';

describe('autoDownloadPressAccess', () => {
  it('lets a signed-out press write auto download settings', () => {
    expect(
      autoDownloadPressAccess({
        autoDownloadAllowed: true,
        isSignedIn: false,
        isTierKnown: true,
        surface: 'settings_toggle',
      })
    ).toBe('run');
  });

  it('lets a free signed-in press write auto download settings', () => {
    expect(
      autoDownloadPressAccess({
        autoDownloadAllowed: true,
        isSignedIn: true,
        isTierKnown: true,
        surface: 'podcast_toggle',
      })
    ).toBe('run');
  });
});
