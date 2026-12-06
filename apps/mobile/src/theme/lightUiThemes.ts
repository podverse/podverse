import type { UITheme } from '@podverse/org-tokens';

/** Themes whose surfaces are light enough for dark system chrome. */
export const LIGHT_UI_THEMES: readonly UITheme[] = ['light', 'dawn', 'graphite-light'];

export const isLightUiTheme = (theme: UITheme): boolean => {
  return LIGHT_UI_THEMES.includes(theme);
};
