import { describe, expect, it } from 'vitest';

import {
  DEFAULT_WEBLATE_PROJECT,
  DEFAULT_WEBLATE_URL,
  redactSecret,
  resolveWeblateConfig,
  resolveWeblateConnection,
} from './env.js';

describe('resolveWeblateConnection', () => {
  it('defaults the Hosted Weblate URL and Podverse project slug', () => {
    expect(resolveWeblateConnection({ env: {} })).toEqual({
      url: DEFAULT_WEBLATE_URL,
      project: DEFAULT_WEBLATE_PROJECT,
    });
  });
});

describe('resolveWeblateConfig', () => {
  it('uses WEBLATE_API_TOKEN from the environment without prompting', async () => {
    let prompted = false;
    const config = await resolveWeblateConfig({
      env: { WEBLATE_API_TOKEN: 'wlu_env_token' },
      stdinIsTTY: true,
      promptToken: async () => {
        prompted = true;
        return 'wlu_prompt_token';
      },
    });
    expect(config.token).toBe('wlu_env_token');
    expect(prompted).toBe(false);
  });

  it('prompts for the token on a TTY when the environment is unset', async () => {
    const config = await resolveWeblateConfig({
      env: {},
      stdinIsTTY: true,
      promptToken: async () => 'wlu_prompt_token',
    });
    expect(config.token).toBe('wlu_prompt_token');
  });

  it('refuses to prompt when stdin is not a TTY', async () => {
    await expect(
      resolveWeblateConfig({
        env: {},
        stdinIsTTY: false,
        promptToken: async () => 'wlu_prompt_token',
      })
    ).rejects.toThrow('WEBLATE_API_TOKEN is unset');
  });
});

describe('redactSecret', () => {
  it('removes the token from error text', () => {
    expect(redactSecret('Authorization Token wlu_secret failed', 'wlu_secret')).toBe(
      'Authorization Token [redacted] failed'
    );
  });
});
