import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HOME_LIST_VIEW_MODE_SCOPE_PODCASTS } from '@podverse/helpers';

import type { ViewSelectedOption } from '../../components/ViewSelector/ViewSelector';
import { LocalSettingsProvider } from '../../contexts/LocalSettings';
import type { LocalSettingsState } from '../../utils/localSettings/localSettings';
import { writeSortPrefIntoStore } from '../../utils/localSettings/sortPrefs';
import { useListViewMode } from '../useListViewMode';

vi.mock('../../config', () => ({
  getConfig: () => ({
    public: {
      listScreens: {
        browse: { chip: null, sort: null, view: null },
        home: { chip: null, sort: null, view: null },
      },
      theme: {
        default: 'dark',
        valid: 'dark,light',
      },
    },
  }),
}));

const settingsShell = (): LocalSettingsState => ({
  aqc: { rd: false, rp: false },
  sba: { library: true },
  seda: false,
  uit: 'dark',
  vs: 'rows',
});

const writeSettingsCookie = (settings: LocalSettingsState): void => {
  document.cookie = `local-settings=${encodeURIComponent(JSON.stringify(settings))}; path=/`;
};

const clearSettingsCookie = (): void => {
  document.cookie = 'local-settings=; path=/; max-age=0';
};

describe('useListViewMode', () => {
  afterEach(() => {
    cleanup();
    clearSettingsCookie();
  });

  it('renders the server store on the first pass when the cookie has a different view', () => {
    const serverStore = writeSortPrefIntoStore([], HOME_LIST_VIEW_MODE_SCOPE_PODCASTS, {
      viewMode: 'grid',
    });
    writeSettingsCookie({
      ...settingsShell(),
      sp: writeSortPrefIntoStore([], HOME_LIST_VIEW_MODE_SCOPE_PODCASTS, { viewMode: 'rows' }),
    });

    const seen: ViewSelectedOption[] = [];
    renderHook(
      () => {
        const { viewSelected } = useListViewMode(HOME_LIST_VIEW_MODE_SCOPE_PODCASTS);
        seen.push(viewSelected);
        return viewSelected;
      },
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LocalSettingsProvider ssrLocalSettings={{ ...settingsShell(), sp: serverStore }}>
            {children}
          </LocalSettingsProvider>
        ),
      }
    );

    expect(seen[0]).toBe('grid');
  });
});
