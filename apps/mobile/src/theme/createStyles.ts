import type { MobileThemeStyles } from '@podverse/org-react-native';
import { createStyles } from '@podverse/org-react-native';
import type { UITheme } from '@podverse/org-tokens';
import { extendTheme, getThemeTokens } from '@podverse/org-tokens';

export { createStyles };
export type { MobileThemeStyles };

/**
 * Dark screen uses the tab-bar surface and the pane sheet uses page ink. Every other theme
 * keeps the package mapping: screen is `background.primary`, pane sheet is `background.secondary`.
 */
export function createPodverseStyles(
  theme: UITheme,
  base: MobileThemeStyles = createStyles(theme),
): MobileThemeStyles {
  if (theme !== 'dark') {
    return base;
  }

  const tokens = getThemeTokens(theme);
  return extendTheme(base, {
    paneSheet: { backgroundColor: tokens.background.primary },
    screen: { backgroundColor: tokens.background.secondary },
  });
}
