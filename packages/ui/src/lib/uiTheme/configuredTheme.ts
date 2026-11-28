import type { RemoteThemeDefinition } from '../customThemes/customThemes';
import { ALL_POSSIBLE_THEMES } from './uiTheme';

export type ConfiguredThemeSelection = {
  validThemesConfig: string | undefined;
  defaultThemeConfig: string | undefined;
  customThemes: readonly RemoteThemeDefinition[];
};

const ALL_AVAILABLE_VALUE = 'all-available';

export function resolveConfiguredThemeIds(input: ConfiguredThemeSelection): string[] {
  const customThemeIds = input.customThemes.map((theme) => theme.id);
  const validThemesConfig = input.validThemesConfig?.trim();

  const withCustom = (builtIn: readonly string[]): string[] => {
    return [...new Set<string>([...builtIn, ...customThemeIds])];
  };

  if (
    validThemesConfig === undefined ||
    validThemesConfig === '' ||
    validThemesConfig.toLowerCase() === ALL_AVAILABLE_VALUE
  ) {
    return withCustom([...ALL_POSSIBLE_THEMES]);
  }

  const tokens = validThemesConfig
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token !== '');

  const matched: string[] = [];
  for (const token of tokens) {
    const builtIn = ALL_POSSIBLE_THEMES.find((theme) => theme === token);
    if (builtIn !== undefined) {
      matched.push(builtIn);
    } else if (typeof window !== 'undefined') {
      console.warn(
        `[Theme Config] Invalid theme "${token}" in NEXT_PUBLIC_SUPPORTED_THEMES. Valid themes are: ${ALL_POSSIBLE_THEMES.join(', ')}`
      );
    }
  }

  if (matched.length === 0) {
    if (typeof window !== 'undefined') {
      console.warn(
        `[Theme Config] No valid themes found in NEXT_PUBLIC_SUPPORTED_THEMES. Using all themes: ${ALL_POSSIBLE_THEMES.join(', ')}`
      );
    }
    return withCustom([...ALL_POSSIBLE_THEMES]);
  }

  return withCustom(matched);
}

export function resolveConfiguredDefaultThemeId(input: ConfiguredThemeSelection): string {
  const validThemes = resolveConfiguredThemeIds(input);
  const defaultThemeConfig = input.defaultThemeConfig?.trim().toLowerCase();

  if (defaultThemeConfig) {
    const builtInMatch = ALL_POSSIBLE_THEMES.find(
      (theme) => theme === defaultThemeConfig
    )?.toLowerCase();
    if (builtInMatch !== undefined && validThemes.includes(builtInMatch)) {
      return builtInMatch;
    }
    if (validThemes.includes(defaultThemeConfig)) {
      return defaultThemeConfig;
    }
    if (typeof window !== 'undefined') {
      console.warn(
        `[Theme Config] Invalid default theme "${defaultThemeConfig}" in NEXT_PUBLIC_DEFAULT_THEME. Valid themes are: ${validThemes.join(', ')}. Using fallback.`
      );
    }
  }

  const firstCustomTheme = input.customThemes.at(0);
  if (firstCustomTheme !== undefined) {
    return firstCustomTheme.id;
  }

  if (validThemes.includes('dark')) {
    return 'dark';
  }
  return validThemes[0] || 'dark';
}

export function resolveConfiguredThemeId(
  value: string | null | undefined,
  input: ConfiguredThemeSelection
): string {
  const validUIThemes = resolveConfiguredThemeIds(input);
  const defaultTheme = resolveConfiguredDefaultThemeId(input);

  if (value === null || value === undefined || value === '') {
    return defaultTheme;
  }

  const themeLower = value.toLowerCase();
  const match = validUIThemes.find((theme) => theme === themeLower);
  return match !== undefined ? match : defaultTheme;
}

export function configuredThemeOptionLabel(
  themeId: string,
  locale: string,
  builtInThemeIds: ReadonlySet<string>,
  customTheme: RemoteThemeDefinition | undefined,
  builtInLabel: (themeId: string) => string
): string {
  if (builtInThemeIds.has(themeId)) {
    return builtInLabel(themeId);
  }
  const localeLabel = customTheme?.labels?.[locale];
  if (localeLabel) {
    return localeLabel;
  }
  const englishLabel = customTheme?.labels?.['en-US'];
  if (englishLabel) {
    return englishLabel;
  }
  return customTheme?.id ?? themeId;
}
