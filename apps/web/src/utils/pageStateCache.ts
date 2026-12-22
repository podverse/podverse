import { isPlainObject } from '@podverse/helpers';

export interface PageState<TParams, TData = unknown> {
  filterParams: TParams;
  data?: TData;
  scrollPosition: number;
  timestamp: number;
}

const isPageState = <TParams, TData>(value: unknown): value is PageState<TParams, TData> =>
  isPlainObject(value) &&
  'filterParams' in value &&
  typeof value.scrollPosition === 'number' &&
  typeof value.timestamp === 'number';

const CACHE_KEY_PREFIX = 'pv-page-state-';
const MAX_AGE_MS = 30 * 60 * 1000; // 30 minutes

export function savePageState<TParams, TData = unknown>(
  routeKey: string,
  state: Omit<PageState<TParams, TData>, 'timestamp'>
) {
  if (typeof window === 'undefined') {
    return;
  }

  const cacheKey = CACHE_KEY_PREFIX + routeKey;
  const stateWithTimestamp: PageState<TParams, TData> = {
    ...state,
    timestamp: Date.now(),
  };
  sessionStorage.setItem(cacheKey, JSON.stringify(stateWithTimestamp));
}

export function getPageState<TParams, TData = unknown>(
  routeKey: string
): PageState<TParams, TData> | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const cacheKey = CACHE_KEY_PREFIX + routeKey;
  const cached = sessionStorage.getItem(cacheKey);

  if (!cached) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(cached);
    if (!isPageState<TParams, TData>(parsed)) {
      sessionStorage.removeItem(cacheKey);
      return null;
    }
    const state = parsed;
    // Check if cache is still fresh
    if (Date.now() - state.timestamp > MAX_AGE_MS) {
      sessionStorage.removeItem(cacheKey);
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

export function clearPageState(routeKey: string) {
  if (typeof window === 'undefined') {
    return;
  }
  sessionStorage.removeItem(CACHE_KEY_PREFIX + routeKey);
}

export function getScrollPosition(containerId = 'mainOuterWrapper'): number {
  if (typeof window === 'undefined') {
    return 0;
  }
  const el = document.getElementById(containerId);
  return el?.scrollTop ?? 0;
}

export function restoreScrollPosition(position: number, containerId = 'mainOuterWrapper') {
  if (typeof window === 'undefined') {
    return;
  }
  const el = document.getElementById(containerId);
  if (el) {
    // Use requestAnimationFrame to ensure DOM is ready
    requestAnimationFrame(() => {
      el.scrollTo({ top: position });
    });
  }
}

/**
 * Returns a new object with only defined (non-undefined) properties.
 * Useful for conditionally including properties in object spreads.
 *
 * @example
 * // Instead of: ...(value !== undefined ? { prop: value } : {})
 * // Use: ...definedProps({ prop: value })
 */
export function definedProps<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result;
}
