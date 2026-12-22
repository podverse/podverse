import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicClientConfig } from '@podverse/helpers';
import { ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL } from '@podverse/helpers';

import { getConfig, type WebConfig } from './index';
import { applyPublicClientConfig } from './publicClientConfig';

const membership: PublicClientConfig['membership'] = {
  freeTrialExpirationSeconds: 0,
  premiumMembershipCostMonthly: 3,
  premiumMembershipCostAnnually: 30,
  maxAddByRSSFeeds: 5,
  trialAllowDirectoryAddByRSS: false,
  trialMaxManualRefreshesPerHour: 0,
  trialTrackStats: false,
  trialAllowNotifications: false,
  premiumAllowDirectoryAddByRSS: true,
  premiumMaxManualRefreshesPerHour: 0,
  premiumTrackStats: true,
  premiumAllowNotifications: true,
  freeTrialDays: 0,
  annuallySavingsPercent: 0,
  monthlyEquivalentAnnually: 36,
};

function fixtureConfig(): WebConfig {
  const config = getConfig();
  return {
    ...config,
    public: {
      ...config.public,
      brand: {
        ...config.public.brand,
        name: 'Env Brand',
        domain: 'env.example',
      },
      contact: {
        email: 'env@example.com',
      },
      legal: {
        ...config.public.legal,
        name: 'Env Legal',
        terms: { version: 'env-terms' },
        tasteProfileAgreement: { version: 'env-taste' },
        valueForValueAgreement: { version: 'env-v4v' },
      },
      stats: {
        trackEventRetentionDays: 30,
      },
      account: {
        signupMode: 'admin_only_username',
        contactEmail: 'env@example.com',
      },
    },
  };
}

function remoteConfig(
  signupMode: PublicClientConfig['instance']['signupMode']
): PublicClientConfig {
  return {
    membership,
    playlistLimits: {
      maxPerPlaylist: 8,
      nameMaxLength: 40,
    },
    instance: {
      brandName: 'Api Brand',
      legalName: 'Api Legal',
      contactEmail: 'api@example.com',
      signupMode,
      secondFactorMode: 'optional',
      termsVersion: 'api-terms',
      tasteProfileAgreementVersion: 'api-taste',
      valueForValueAgreementVersion: 'api-v4v',
      statsRetentionDays: 14,
    },
  };
}

describe('applyPublicClientConfig', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE', 'admin_only_username');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps env instance fields and uses the helper playlist limits when the remote config is null', () => {
    const resolved = applyPublicClientConfig(fixtureConfig(), null);

    expect(resolved.public.brand.name).toBe('Env Brand');
    expect(resolved.public.brand.domain).toBe('env.example');
    expect(resolved.public.account.signupMode).toBe('admin_only_username');
    expect(resolved.public.contact.email).toBe('env@example.com');
    expect(resolved.public.account.contactEmail).toBe('env@example.com');
    expect(resolved.public.legal.name).toBe('Env Legal');
    expect(resolved.public.legal.terms.version).toBe('env-terms');
    expect(resolved.public.legal.tasteProfileAgreement.version).toBe('env-taste');
    expect(resolved.public.legal.valueForValueAgreement.version).toBe('env-v4v');
    expect(resolved.public.stats.trackEventRetentionDays).toBe(30);
    expect(resolved.public.playlistLimits).toEqual({
      maxPerPlaylist: 5,
      nameMaxLength: 50,
    });
    expect(resolved.public.directoryFilter).toBe('column');
  });

  it('replaces the instance fields and playlist limits from the payload', () => {
    const resolved = applyPublicClientConfig(
      fixtureConfig(),
      remoteConfig(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL)
    );

    expect(resolved.public.brand.name).toBe('Api Brand');
    expect(resolved.public.brand.domain).toBe('env.example');
    expect(resolved.public.account.signupMode).toBe('user_signup_email');
    expect(resolved.public.contact.email).toBe('api@example.com');
    expect(resolved.public.account.contactEmail).toBe('api@example.com');
    expect(resolved.public.legal.name).toBe('Api Legal');
    expect(resolved.public.legal.terms.version).toBe('api-terms');
    expect(resolved.public.legal.tasteProfileAgreement.version).toBe('api-taste');
    expect(resolved.public.legal.valueForValueAgreement.version).toBe('api-v4v');
    expect(resolved.public.stats.trackEventRetentionDays).toBe(14);
    expect(resolved.public.playlistLimits).toEqual({
      maxPerPlaylist: 8,
      nameMaxLength: 40,
    });
    expect(resolved.public.directoryFilter).toBe('column');
  });

  it('applies directoryFilter from the payload and defaults unknown values to column', () => {
    const withEngine = applyPublicClientConfig(fixtureConfig(), {
      ...remoteConfig(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL),
      directoryFilter: 'engine',
    });
    const withOff = applyPublicClientConfig(fixtureConfig(), {
      ...remoteConfig(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL),
      directoryFilter: 'off',
    });
    const remote = remoteConfig(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL);
    Reflect.set(remote, 'directoryFilter', 'not-a-mode');
    const unknown = applyPublicClientConfig(fixtureConfig(), remote);

    expect(withEngine.public.directoryFilter).toBe('engine');
    expect(withOff.public.directoryFilter).toBe('off');
    expect(unknown.public.directoryFilter).toBe('column');
  });

  it('keeps the env signup mode when the payload mode is not one of the three modes', () => {
    const remote = remoteConfig(ACCOUNT_SIGNUP_MODE_USER_SIGNUP_EMAIL);
    Reflect.set(remote.instance, 'signupMode', 'not_a_mode');

    const resolved = applyPublicClientConfig(fixtureConfig(), remote);

    expect(resolved.public.account.signupMode).toBe('admin_only_username');
    expect(resolved.public.brand.name).toBe('Api Brand');
    expect(resolved.public.contact.email).toBe('api@example.com');
    expect(resolved.public.account.contactEmail).toBe('api@example.com');
    expect(resolved.public.legal.name).toBe('Api Legal');
    expect(resolved.public.legal.terms.version).toBe('api-terms');
    expect(resolved.public.legal.tasteProfileAgreement.version).toBe('api-taste');
    expect(resolved.public.legal.valueForValueAgreement.version).toBe('api-v4v');
    expect(resolved.public.stats.trackEventRetentionDays).toBe(14);
    expect(resolved.public.playlistLimits).toEqual({
      maxPerPlaylist: 8,
      nameMaxLength: 40,
    });
  });
});

describe('web signup mode config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reads a valid env mode', () => {
    vi.stubEnv('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE', 'admin_only_email');
    expect(getConfig().public.account.signupMode).toBe('admin_only_email');
  });

  it('leaves signup mode unset when the env value is missing', () => {
    vi.stubEnv('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE', '');
    expect(getConfig().public.account.signupMode).toBeUndefined();
  });

  it('rejects an env value that is not one of the three modes', () => {
    vi.stubEnv('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE', 'not_a_mode');
    expect(() => getConfig()).toThrow('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE is invalid');
  });
});
