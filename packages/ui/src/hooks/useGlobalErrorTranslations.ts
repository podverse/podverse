'use client';

import { useEffect, useState } from 'react';

import type { MiscTranslations } from '../lib/errorBoundary/loadGlobalErrorTranslations';
import {
  DEFAULT_GLOBAL_ERROR_FALLBACK_ERRORS,
  DEFAULT_GLOBAL_ERROR_FALLBACK_MISC,
  loadGlobalErrorTranslations,
} from '../lib/errorBoundary/loadGlobalErrorTranslations';

type GlobalErrorTranslationState = {
  errors: Record<string, string>;
  misc: MiscTranslations;
};

/**
 * Loads global-error strings once. Callers pass inline loaders, so each render has a new
 * function identity; the effect reads the loaders from the render that started it.
 */
export function useGlobalErrorTranslations(
  loadMessages: (locale: string) => Promise<unknown>,
  loadFallback: () => Promise<unknown>
): { tErrors: (key: string) => string; tMisc: (key: string) => string } {
  const [translations, setTranslations] = useState<GlobalErrorTranslationState>({
    errors: DEFAULT_GLOBAL_ERROR_FALLBACK_ERRORS,
    misc: DEFAULT_GLOBAL_ERROR_FALLBACK_MISC,
  });

  useEffect(() => {
    loadGlobalErrorTranslations({
      loadMessages,
      loadFallback,
      fallbackErrors: DEFAULT_GLOBAL_ERROR_FALLBACK_ERRORS,
      fallbackMisc: DEFAULT_GLOBAL_ERROR_FALLBACK_MISC,
    }).then(setTranslations);
  }, []);

  const tErrors = (key: string): string => {
    return translations.errors[key] ?? key;
  };

  const tMisc = (key: string): string => {
    const value = translations.misc[key];
    return typeof value === 'string' ? value : key;
  };

  return { tErrors, tMisc };
}
