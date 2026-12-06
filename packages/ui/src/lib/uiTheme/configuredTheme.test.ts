import { describe, expect, it } from 'vitest';

import { ALL_THEME_IDS } from '@podverse/org-tokens';

import type { RemoteThemeDefinition } from '../customThemes/customThemes';
import type { ConfiguredThemeSelection } from './configuredTheme';
import {
  configuredThemeOptionLabel,
  resolveConfiguredDefaultThemeId,
  resolveConfiguredThemeId,
  resolveConfiguredThemeIds,
} from './configuredTheme';

const builtInThemeIds = [...ALL_THEME_IDS];

const builtInThemeIdSet = new Set<string>(builtInThemeIds);

function customTheme(id: string, labels?: RemoteThemeDefinition['labels']): RemoteThemeDefinition {
  return {
    id,
    cssVariables: { '--pv-color-brand-primary': '#123456' },
    ...(labels === undefined ? {} : { labels }),
  };
}

function themeSelection(
  overrides: Partial<ConfiguredThemeSelection> = {}
): ConfiguredThemeSelection {
  return {
    validThemesConfig: undefined,
    defaultThemeConfig: undefined,
    customThemes: [],
    ...overrides,
  };
}

const brandMidnight = customTheme('brand-midnight');
const brandDaylight = customTheme('brand-daylight');

describe('resolveConfiguredThemeIds', () => {
  it('returns every built-in theme when the valid list is blank or missing', () => {
    expect(resolveConfiguredThemeIds(themeSelection({ validThemesConfig: '' }))).toEqual(
      builtInThemeIds
    );
    expect(resolveConfiguredThemeIds(themeSelection({ validThemesConfig: undefined }))).toEqual(
      builtInThemeIds
    );
  });

  it('returns every built-in theme when the valid list is all-available', () => {
    expect(
      resolveConfiguredThemeIds(themeSelection({ validThemesConfig: 'all-available' }))
    ).toEqual(builtInThemeIds);
    expect(
      resolveConfiguredThemeIds(themeSelection({ validThemesConfig: 'ALL-AVAILABLE' }))
    ).toEqual(builtInThemeIds);
  });

  it('keeps recognized built-in ids and drops unrecognized tokens', () => {
    expect(
      resolveConfiguredThemeIds(themeSelection({ validThemesConfig: 'dark,invalid,light' }))
    ).toEqual(['dark', 'light']);
  });

  it('appends a custom theme id after the configured built-in ids', () => {
    expect(
      resolveConfiguredThemeIds(
        themeSelection({
          validThemesConfig: 'dark',
          customThemes: [brandMidnight],
        })
      )
    ).toEqual(['dark', 'brand-midnight']);
  });

  it('appends custom theme ids after every built-in theme when the valid list is blank', () => {
    expect(
      resolveConfiguredThemeIds(
        themeSelection({
          validThemesConfig: '',
          customThemes: [brandMidnight, brandDaylight],
        })
      )
    ).toEqual([...builtInThemeIds, 'brand-midnight', 'brand-daylight']);
  });
});

describe('resolveConfiguredDefaultThemeId', () => {
  it('falls back to dark when the configured default is not a valid theme', () => {
    expect(
      resolveConfiguredDefaultThemeId(
        themeSelection({
          validThemesConfig: 'dark,light',
          defaultThemeConfig: 'invalid',
        })
      )
    ).toBe('dark');
  });

  it('uses a configured built-in default ahead of the first custom theme', () => {
    const input = themeSelection({
      validThemesConfig: '',
      defaultThemeConfig: 'light',
      customThemes: [brandMidnight, brandDaylight],
    });
    expect(resolveConfiguredDefaultThemeId(input)).toBe('light');
    expect(resolveConfiguredThemeId('light', input)).toBe('light');
    expect(resolveConfiguredThemeId('unknown-theme', input)).toBe('light');
  });

  it('uses a configured custom theme id when that id is available', () => {
    expect(
      resolveConfiguredDefaultThemeId(
        themeSelection({
          validThemesConfig: '',
          defaultThemeConfig: 'brand-daylight',
          customThemes: [brandMidnight, brandDaylight],
        })
      )
    ).toBe('brand-daylight');
  });

  it('uses the first custom theme when the default is blank', () => {
    const input = themeSelection({
      validThemesConfig: '',
      defaultThemeConfig: '',
      customThemes: [brandMidnight, brandDaylight],
    });
    expect(resolveConfiguredDefaultThemeId(input)).toBe('brand-midnight');
    expect(resolveConfiguredThemeId(undefined, input)).toBe('brand-midnight');
  });

  it('keeps a built-in default when a custom theme is also loaded', () => {
    expect(
      resolveConfiguredDefaultThemeId(
        themeSelection({
          validThemesConfig: '',
          defaultThemeConfig: 'violet',
          customThemes: [customTheme('custom_verdigris_forge')],
        })
      )
    ).toBe('violet');
  });

  it('uses the first custom theme when the configured default is not valid', () => {
    expect(
      resolveConfiguredDefaultThemeId(
        themeSelection({
          validThemesConfig: 'dark,light',
          defaultThemeConfig: 'invalid',
          customThemes: [brandMidnight],
        })
      )
    ).toBe('brand-midnight');
  });
});

describe('resolveConfiguredThemeId', () => {
  it('matches a lowercased value and falls back to the configured default', () => {
    const input = themeSelection({
      validThemesConfig: 'dark,light',
      defaultThemeConfig: 'light',
    });
    expect(resolveConfiguredThemeId('DARK', input)).toBe('dark');
    expect(resolveConfiguredThemeId('not-a-theme', input)).toBe('light');
    expect(resolveConfiguredThemeId(undefined, input)).toBe('light');
    expect(resolveConfiguredThemeId(null, input)).toBe('light');
    expect(resolveConfiguredThemeId('', input)).toBe('light');
  });
});

describe('configuredThemeOptionLabel', () => {
  it('uses the built-in label when the id is a built-in theme', () => {
    expect(
      configuredThemeOptionLabel(
        'dark',
        'es',
        builtInThemeIdSet,
        customTheme('dark', { es: 'Oscuro', 'en-US': 'Dark custom' }),
        (themeId) => `built-in:${themeId}`
      )
    ).toBe('built-in:dark');
  });

  it('uses the locale label for a custom theme', () => {
    expect(
      configuredThemeOptionLabel(
        'brand-midnight',
        'es',
        builtInThemeIdSet,
        customTheme('brand-midnight', { es: 'Medianoche', 'en-US': 'Midnight' }),
        () => 'built-in'
      )
    ).toBe('Medianoche');
  });

  it('uses the en-US label when the locale has no label', () => {
    expect(
      configuredThemeOptionLabel(
        'brand-midnight',
        'fr',
        builtInThemeIdSet,
        customTheme('brand-midnight', { 'en-US': 'Midnight' }),
        () => 'built-in'
      )
    ).toBe('Midnight');
  });

  it('uses the en-US label when the locale label is empty', () => {
    expect(
      configuredThemeOptionLabel(
        'brand-midnight',
        'es',
        builtInThemeIdSet,
        customTheme('brand-midnight', { es: '', 'en-US': 'Midnight' }),
        () => 'built-in'
      )
    ).toBe('Midnight');
  });

  it('uses the custom theme id when the theme has no labels', () => {
    expect(
      configuredThemeOptionLabel(
        'brand-midnight',
        'es',
        builtInThemeIdSet,
        customTheme('brand-midnight'),
        () => 'built-in'
      )
    ).toBe('brand-midnight');
  });

  it('uses the theme id when no custom theme is loaded', () => {
    expect(
      configuredThemeOptionLabel(
        'brand-midnight',
        'en-US',
        builtInThemeIdSet,
        undefined,
        () => 'built-in'
      )
    ).toBe('brand-midnight');
  });
});
