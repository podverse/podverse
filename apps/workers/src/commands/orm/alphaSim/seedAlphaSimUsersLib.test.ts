import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  PREMIUM_EXTENSION_DAYS,
  premiumExtensionDue,
  premiumExtensionEnd,
  readSimProfiles,
  simEmail,
} from './seedAlphaSimUsersLib.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('alpha sim seed helpers', () => {
  const now = new Date('2026-11-30T12:00:00.000Z');

  it('renews Premium when the end is inside 60 days and keeps a longer grant', () => {
    expect(premiumExtensionDue(null, now)).toBe(true);
    expect(premiumExtensionDue(new Date(now.getTime() + 30 * DAY_MS), now)).toBe(true);
    expect(premiumExtensionDue(new Date(now.getTime() - DAY_MS), now)).toBe(true);
    expect(premiumExtensionDue(new Date(now.getTime() + 90 * DAY_MS), now)).toBe(false);
  });

  it('sets the new end 365 days from the run', () => {
    expect(premiumExtensionEnd(now).getTime() - now.getTime()).toBe(
      PREMIUM_EXTENSION_DAYS * DAY_MS
    );
  });

  it('reads the committed profiles as example.com accounts', () => {
    const profilesPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../../../../../tools/alpha-sim-users/profiles.json'
    );
    const accounts = readSimProfiles(profilesPath);
    expect(accounts).toHaveLength(20);
    const first = accounts[0];
    expect(first).toBeDefined();
    expect(simEmail(first?.slug ?? '')).toBe('alpha-sim-podfather-daily@example.com');
    expect(accounts.map((account) => account.slug)).toContain('album-skimmer');
  });
});
