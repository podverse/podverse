import { useCallback, useEffect, useState } from 'react';

import type { SortPrefScope } from '@podverse/helpers';
import { buildSortPrefScopeKey } from '@podverse/helpers';

import type { ViewSelectedOption } from '../components/ViewSelector/ViewSelector';
import { useLocalSettings } from '../contexts/LocalSettings';
import { webViewFallback } from '../lib/listScreenDefaults';
import {
  getParsedLocalSettings,
  getStoredSortPref,
  updateStoredSortPref,
} from '../utils/localSettings/localSettings';
import { readSortPrefFromStore } from '../utils/localSettings/sortPrefs';
import { isListViewMode, resolveListViewMode } from './listViewMode';

type ListViewModeListener = () => void;

const listViewModeListeners = new Set<ListViewModeListener>();

const subscribeListViewMode = (listener: ListViewModeListener): (() => void) => {
  listViewModeListeners.add(listener);
  return () => {
    listViewModeListeners.delete(listener);
  };
};

const notifyListViewMode = (): void => {
  for (const listener of listViewModeListeners) {
    listener();
  }
};

const fallbackForScope = (scope: SortPrefScope): ViewSelectedOption => {
  if (scope.kind !== 'list') {
    return 'rows';
  }
  if (scope.name.startsWith('browse-')) {
    return webViewFallback('browse');
  }
  if (scope.name.startsWith('home-')) {
    return webViewFallback('home');
  }
  return 'rows';
};

const readScopedViewMode = (scope: SortPrefScope): ViewSelectedOption | null => {
  const stored = getStoredSortPref(getParsedLocalSettings(), scope);
  return isListViewMode(stored?.viewMode) ? stored.viewMode : null;
};

/**
 * List vs grid for one channel list (`podcasts`, `artists`, Home medium chips, …).
 *
 * Writes only that scope's `viewMode`. Pages that omit a scope keep the global `vs`.
 */
export function useListViewMode(scope: SortPrefScope | null): {
  setViewSelected: (view: ViewSelectedOption) => void;
  viewSelected: ViewSelectedOption;
} {
  const {
    setViewSelected: setGlobalViewSelected,
    sortPrefStore,
    viewSelected: globalViewSelected,
  } = useLocalSettings();
  const scopeKey = scope === null ? null : buildSortPrefScopeKey(scope);

  const [scopedView, setScopedView] = useState<ViewSelectedOption | null>(() => {
    if (scope === null) {
      return null;
    }
    // The request store is the source for this first value, so server HTML and the client agree.
    const stored = readSortPrefFromStore(sortPrefStore, scope);
    return isListViewMode(stored?.viewMode) ? stored.viewMode : null;
  });

  useEffect(() => {
    if (scope === null) {
      setScopedView(null);
      return;
    }

    const read = () => {
      setScopedView(readScopedViewMode(scope));
    };

    read();
    return subscribeListViewMode(read);
  }, [scope, scopeKey]);

  const setScopedViewSelected = useCallback(
    (view: ViewSelectedOption) => {
      if (scope === null) {
        setGlobalViewSelected(view);
        return;
      }

      setScopedView(view);
      updateStoredSortPref(scope, { viewMode: view });
      notifyListViewMode();
    },
    [scope, setGlobalViewSelected]
  );

  if (scope === null) {
    return {
      setViewSelected: setGlobalViewSelected,
      viewSelected: globalViewSelected,
    };
  }

  return {
    setViewSelected: setScopedViewSelected,
    viewSelected: resolveListViewMode(scopedView ?? undefined, fallbackForScope(scope)),
  };
}
