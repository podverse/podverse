export const V4_CANONICAL_LOCALES = [
  'en-US',
  'el-GR',
  'es',
  'fr',
  'da',
  'de',
  'ia',
  'it',
  'ja',
  'lt',
  'nb',
  'nl',
  'oc',
  'pt',
  'pt-BR',
  'ru',
  'sv',
  'ta',
  'tr',
] as const;

export type V4CanonicalLocale = (typeof V4_CANONICAL_LOCALES)[number];

const ALIASES: Record<string, V4CanonicalLocale> = {
  en: 'en-US',
  'en-us': 'en-US',
  'en-US': 'en-US',
  el: 'el-GR',
  'el-gr': 'el-GR',
  'el-GR': 'el-GR',
  nb: 'nb',
  'nb-no': 'nb',
  'nb-NO': 'nb',
  nb_NO: 'nb',
  pt_BR: 'pt-BR',
  'pt-br': 'pt-BR',
  'pt-BR': 'pt-BR',
};

export function isV4CanonicalLocale(value: string): value is V4CanonicalLocale {
  return V4_CANONICAL_LOCALES.some((locale) => locale === value);
}

export function normalizeV4Locale(code: string): V4CanonicalLocale {
  const trimmed = code.trim();
  const direct = ALIASES[trimmed];
  if (direct !== undefined) {
    return direct;
  }

  const hyphenated = trimmed.replaceAll('_', '-');
  const lower = hyphenated.toLowerCase();
  const fromLower = ALIASES[lower] ?? ALIASES[hyphenated];
  if (fromLower !== undefined) {
    return fromLower;
  }

  if (isV4CanonicalLocale(hyphenated)) {
    return hyphenated;
  }

  throw new Error(`Unknown v4 locale code ${code}`);
}
