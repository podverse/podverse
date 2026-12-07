import type { PropsWithChildren } from 'react';
import { useCallback } from 'react';

import { ThemeProvider as OrgThemeProvider } from '@podverse/org-react-native';
import type { UITheme } from '@podverse/org-tokens';

import { readUIThemePref, writeUIThemePref } from '../prefs/uiTheme';
import { createPodverseStyles } from './createStyles';

export function ThemeProvider({ children }: PropsWithChildren) {
  const readTheme = useCallback(() => readUIThemePref(), []);
  const writeTheme = useCallback((theme: UITheme) => writeUIThemePref(theme), []);

  return (
    <OrgThemeProvider
      extendStyles={createPodverseStyles}
      readTheme={readTheme}
      writeTheme={writeTheme}
    >
      {children}
    </OrgThemeProvider>
  );
}
