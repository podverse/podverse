import { describe, expect, it, vi } from 'vitest';

import type { LocaleRequestContext } from '../test/localeRequestStore';
import { localeRequestStore } from '../test/localeRequestStore';

vi.mock('next/headers', async () => {
  const { readLocaleRequestAcceptLanguage, readLocaleRequestCookie } =
    await import('../test/localeRequestStore');

  return {
    cookies: async () => ({
      get: (name: string) => readLocaleRequestCookie(name),
    }),
    headers: async () => ({
      get: (name: string) =>
        name === 'accept-language' ? readLocaleRequestAcceptLanguage() : null,
    }),
  };
});

vi.mock('../config', () => ({
  getConfig: () => ({
    public: {
      features: {
        locales: {
          supported: 'all-available',
          default: 'en-US',
        },
      },
    },
  }),
}));

vi.mock('../factories/apiRequestService', () => ({
  getSSRApiRequestService: (jwt?: string | null) => ({
    reqAuthMe: async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 40);
      });
      if (jwt === 'token-es') {
        return { account_settings: { account_settings_locale: { locale: 'es' } } };
      }
      if (jwt === 'token-fr') {
        return { account_settings: { account_settings_locale: { locale: 'fr' } } };
      }
      return null;
    },
  }),
}));

import { loadWebRequestConfig } from './request';

function renderLocale(context: LocaleRequestContext) {
  return localeRequestStore.run(context, () => loadWebRequestConfig());
}

describe('request locale', () => {
  it('When two signed-in requests render together, each page uses that account locale, and a signed-out request keeps its cookie.', async () => {
    const [spanish, french, signedOut] = await Promise.all([
      renderLocale({ jwt: 'token-es', nextLocale: 'fr' }),
      renderLocale({ jwt: 'token-fr' }),
      renderLocale({ nextLocale: 'el-GR' }),
    ]);

    expect(spanish.locale).toBe('es');
    expect(french.locale).toBe('fr');
    expect(signedOut.locale).toBe('el-GR');
  });

  it('When a signed-out request has no cookie, the configured default wins over Accept-Language.', async () => {
    const config = await renderLocale({ acceptLanguage: 'es' });

    expect(config.locale).toBe('en-US');
  });
});
