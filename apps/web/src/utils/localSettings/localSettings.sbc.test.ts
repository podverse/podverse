import { beforeEach, describe, expect, it } from 'vitest';

import { getParsedLocalSettings } from './localSettings.js';

function clearLocalSettingsCookie(): void {
  document.cookie = 'local-settings=; path=/; max-age=0';
}

function writeLocalSettings(value: Record<string, unknown>): void {
  document.cookie = `local-settings=${encodeURIComponent(JSON.stringify(value))}; path=/`;
}

const baseSettings = {
  uit: 'light',
  vs: 'grid',
  seda: false,
  aqc: { rp: false, rd: false },
};

describe('local-settings sidebar collapsed (sbc)', () => {
  beforeEach(() => {
    clearLocalSettingsCookie();
  });

  it('starts the side nav shown when no cookie is present', () => {
    expect(getParsedLocalSettings().sbc).toBe(false);
  });

  it('starts the side nav shown when the cookie has no collapsed flag', () => {
    writeLocalSettings(baseSettings);

    expect(getParsedLocalSettings().sbc).toBe(false);
  });

  it('keeps the side nav hidden when the cookie saved that choice', () => {
    writeLocalSettings({ ...baseSettings, sbc: true });

    expect(getParsedLocalSettings().sbc).toBe(true);
  });

  it('keeps the side nav shown and the rest of the cookie when the flag is not a boolean', () => {
    writeLocalSettings({ ...baseSettings, sbc: 'yes' });

    const settings = getParsedLocalSettings();

    expect(settings.sbc).toBe(false);
    expect(settings.uit).toBe('light');
    expect(settings.vs).toBe('grid');
  });
});
