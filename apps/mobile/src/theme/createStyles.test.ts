import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => {
  return {
    StyleSheet: {
      create: <T extends object>(styles: T): T => styles,
    },
  };
});

import { getThemeTokens } from '@podverse/org-tokens';

import { createPodverseStyles } from './createStyles';

describe('createPodverseStyles paneSheet', () => {
  it('uses page ink on dark so the sheet sits on the black screen', () => {
    const tokens = getThemeTokens('dark');
    expect(createPodverseStyles('dark').paneSheet.backgroundColor).toBe(tokens.background.primary);
    expect(createPodverseStyles('dark').screen.backgroundColor).toBe(tokens.background.secondary);
  });

  it('uses the card surface on other themes', () => {
    const tokens = getThemeTokens('light');
    expect(createPodverseStyles('light').paneSheet.backgroundColor).toBe(
      tokens.background.secondary,
    );
  });
});
