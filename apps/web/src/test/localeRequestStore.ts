import { AsyncLocalStorage } from 'node:async_hooks';

import { AuthCookieName } from '@podverse/helpers';

export type LocaleRequestContext = {
  jwt?: string;
  nextLocale?: string;
  acceptLanguage?: string;
};

export const localeRequestStore = new AsyncLocalStorage<LocaleRequestContext>();

export function readLocaleRequestCookie(name: string): { name: string; value: string } | undefined {
  const current = localeRequestStore.getStore();
  if (!current) {
    return undefined;
  }

  let value: string | undefined;
  if (name === AuthCookieName) {
    value = current.jwt;
  } else if (name === 'NEXT_LOCALE') {
    value = current.nextLocale;
  }
  if (value === undefined) {
    return undefined;
  }

  return { name, value };
}

export function readLocaleRequestAcceptLanguage(): string | null {
  return localeRequestStore.getStore()?.acceptLanguage ?? null;
}
