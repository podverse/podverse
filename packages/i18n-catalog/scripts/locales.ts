export const SOURCE_LOCALE = 'en-US';
export const REQUIRED_LOCALES = ['en-US', 'es', 'fr', 'el-GR'] as const;
export const LAYERS = ['shared', 'consumer', 'management', 'mobile'] as const;

export type LayerName = (typeof LAYERS)[number];
export type RequiredLocale = (typeof REQUIRED_LOCALES)[number];

export function isLayerName(value: string): value is LayerName {
  return LAYERS.some((layer) => layer === value);
}

export function isRequiredLocale(value: string): value is RequiredLocale {
  return REQUIRED_LOCALES.some((locale) => locale === value);
}
