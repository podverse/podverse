import type { ConfiguredThemeSelection, RemoteThemeDefinition } from '@podverse/ui';
import {
  resolveConfiguredDefaultThemeId,
  resolveConfiguredThemeId,
  resolveConfiguredThemeIds,
} from '@podverse/ui';

import { getConfig } from '../config';

export type UITheme = string;

function readConfiguredThemeSelection(): ConfiguredThemeSelection {
  return {
    validThemesConfig: getConfig().public.theme.valid,
    defaultThemeConfig: getConfig().public.theme.default,
    customThemes: getCustomThemes(),
  };
}

/**
 * Get the list of valid themes from config, or all themes if config is blank
 */
export function getValidThemes(): UITheme[] {
  return resolveConfiguredThemeIds(readConfiguredThemeSelection());
}

export function getCustomThemes(): RemoteThemeDefinition[] {
  const config = getConfig();
  return config.public.theme.customThemes ?? [];
}

export function getCustomThemeById(themeId: string): RemoteThemeDefinition | undefined {
  return getCustomThemes().find((theme) => theme.id === themeId);
}

/**
 * Default theme from config when valid; otherwise first custom theme when the pack is
 * loaded; otherwise "dark" or the first valid built-in theme.
 */
export function getDefaultTheme(): UITheme {
  return resolveConfiguredDefaultThemeId(readConfiguredThemeSelection());
}

export function toUITheme(value?: string | null): UITheme {
  return resolveConfiguredThemeId(value, readConfiguredThemeSelection());
}

export const UI_THEME_COOKIE = 'mgmt_ui_theme';
