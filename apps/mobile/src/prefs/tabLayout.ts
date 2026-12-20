import AsyncStorage from '@react-native-async-storage/async-storage';

import { moveItem } from '../lib/reorder/moveItem';

/**
 * Device-local tab bar layout. More is always last and is not stored. Hidden content tabs stay
 * registered in the navigator so deep links still resolve, and they appear as rows on More.
 * Opening a row pushes that tab's stack on the More navigator. An unknown stored id is dropped
 * when the bar is read. Search is not a tab. A stored Search slot becomes Recommendations.
 */
export const CONTENT_TAB_IDS = ['Home', 'Browse', 'Recommendations', 'My Library'] as const;

export type ContentTabId = (typeof CONTENT_TAB_IDS)[number];

export const DEFAULT_VISIBLE_TABS: readonly ContentTabId[] = [
  'Home',
  'Browse',
  'Recommendations',
  'My Library',
];

/** Earlier factory bars. Treated as unset so a later default order reaches existing devices. */
const PREVIOUS_DEFAULT_VISIBLE_TABS: readonly (readonly string[])[] = [
  ['Home', 'Search', 'My Library', 'Browse'],
  ['Home', 'Search', 'Browse', 'My Library'],
  ['Home', 'Browse', 'Search', 'My Library'],
];

/** Removed from the bar. A custom order keeps this slot as Recommendations. */
const RETIRED_SEARCH_TAB_ID = 'Search';

const isSameTabOrder = (left: readonly string[], right: readonly string[]): boolean => {
  return left.length === right.length && left.every((tabId, index) => tabId === right[index]);
};

export const MAX_VISIBLE_CONTENT_TABS = 4;

export const TAB_LAYOUT_STORAGE_KEY = 'tabs.visible';

export const TAB_TEST_ID_SLUG: Record<ContentTabId, string> = {
  Browse: 'browse',
  Home: 'home',
  'My Library': 'my-library',
  Recommendations: 'recommendations',
};

export const isContentTabId = (value: string): value is ContentTabId => {
  return CONTENT_TAB_IDS.some((tabId) => tabId === value);
};

export const tabLabelKey = (tabId: ContentTabId | 'More'): string => {
  if (tabId === 'Home') {
    return 'nav.stack.home';
  }
  if (tabId === 'My Library') {
    return 'features.my_library';
  }
  if (tabId === 'Browse') {
    return 'nav.tab.browse';
  }
  if (tabId === 'Recommendations') {
    return 'nav.tab.for_me';
  }
  return 'nav.tab.more';
};

export const parseVisibleTabs = (raw: string | null): ContentTabId[] => {
  if (raw === null) {
    return [...DEFAULT_VISIBLE_TABS];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [...DEFAULT_VISIBLE_TABS];
    }

    const seenStored = new Set<string>();
    const stored: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string' || seenStored.has(item)) {
        continue;
      }
      if (item !== RETIRED_SEARCH_TAB_ID && !isContentTabId(item)) {
        continue;
      }
      seenStored.add(item);
      stored.push(item);
    }

    if (
      stored.length === 0 ||
      PREVIOUS_DEFAULT_VISIBLE_TABS.some((previous) => isSameTabOrder(stored, previous))
    ) {
      return [...DEFAULT_VISIBLE_TABS];
    }

    const seen = new Set<ContentTabId>();
    const result: ContentTabId[] = [];
    for (const item of stored) {
      const tabId = item === RETIRED_SEARCH_TAB_ID ? 'Recommendations' : item;
      if (!isContentTabId(tabId) || seen.has(tabId)) {
        continue;
      }
      seen.add(tabId);
      result.push(tabId);
      if (result.length === MAX_VISIBLE_CONTENT_TABS) {
        break;
      }
    }

    if (result.length === 0) {
      return [...DEFAULT_VISIBLE_TABS];
    }

    return result;
  } catch {
    return [...DEFAULT_VISIBLE_TABS];
  }
};

export const overflowTabs = (visible: readonly ContentTabId[]): ContentTabId[] => {
  return CONTENT_TAB_IDS.filter((tabId) => !visible.includes(tabId));
};

export const moveVisibleTab = (
  visible: readonly ContentTabId[],
  index: number,
  direction: -1 | 1
): ContentTabId[] => {
  const next = [...visible];
  const target = index + direction;
  if (index < 0 || index >= next.length || target < 0 || target >= next.length) {
    return next;
  }

  const current = next[index];
  const swap = next[target];
  if (current === undefined || swap === undefined) {
    return next;
  }

  next[index] = swap;
  next[target] = current;
  return next;
};

export const addVisibleTabAt = (
  visible: readonly ContentTabId[],
  tabId: ContentTabId,
  index: number
): ContentTabId[] => {
  if (visible.includes(tabId)) {
    return [...visible];
  }

  const next = [...visible];
  const clamped = Math.min(Math.max(index, 0), next.length);
  next.splice(clamped, 0, tabId);
  if (next.length <= MAX_VISIBLE_CONTENT_TABS) {
    return next;
  }

  for (let i = next.length - 1; i >= 0; i -= 1) {
    if (next[i] !== tabId) {
      next.splice(i, 1);
      break;
    }
  }
  return next;
};

export const addVisibleTab = (
  visible: readonly ContentTabId[],
  tabId: ContentTabId
): ContentTabId[] => {
  return addVisibleTabAt(visible, tabId, visible.length);
};

export type TabBarSectionId = 'overflow' | 'visible';

export const isTabBarSectionId = (value: string): value is TabBarSectionId => {
  return value === 'overflow' || value === 'visible';
};

export const removeVisibleTab = (
  visible: readonly ContentTabId[],
  tabId: ContentTabId
): ContentTabId[] => {
  if (visible.length <= 1) {
    return [...visible];
  }
  return visible.filter((item) => item !== tabId);
};

export const applyTabBarDrop = (
  visible: readonly ContentTabId[],
  event: {
    fromIndex: number;
    fromSection: TabBarSectionId;
    id: ContentTabId;
    toIndex: number;
    toSection: TabBarSectionId;
  }
): ContentTabId[] => {
  if (event.fromSection === 'visible' && event.toSection === 'visible') {
    return moveItem(visible, event.fromIndex, event.toIndex);
  }
  if (event.fromSection === 'overflow' && event.toSection === 'visible') {
    return addVisibleTabAt(visible, event.id, event.toIndex);
  }
  if (event.fromSection === 'visible' && event.toSection === 'overflow') {
    return removeVisibleTab(visible, event.id);
  }
  return [...visible];
};

export const readVisibleTabs = async (): Promise<ContentTabId[]> => {
  const stored = await AsyncStorage.getItem(TAB_LAYOUT_STORAGE_KEY);
  return parseVisibleTabs(stored);
};

export const writeVisibleTabs = async (visible: readonly ContentTabId[]): Promise<void> => {
  const normalized = parseVisibleTabs(JSON.stringify(visible));
  await AsyncStorage.setItem(TAB_LAYOUT_STORAGE_KEY, JSON.stringify(normalized));
};
