'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

type NavigationType = 'push' | 'pop' | null;

const BACK_NAV_FLAG_KEY = 'pv-back-nav';
const LINK_NAV_FLAG_KEY = 'pv-link-nav';

interface NavigationContextType {
  navigationType: NavigationType;
  isBackNavigation: boolean;
  clearBackNavigationFlag: () => void;
}

const NavigationContext = createContext<NavigationContextType>({
  navigationType: null,
  isBackNavigation: false,
  clearBackNavigationFlag: () => {},
});

/**
 * Check if this is a back navigation by reading the sessionStorage flag.
 * This is synchronous and can be called during render.
 * The flag is NOT cleared by this function - call clearBackNavFlag() after restoration is complete.
 */
export function checkBackNavFlag(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return sessionStorage.getItem(BACK_NAV_FLAG_KEY) === 'true';
}

/**
 * Clear the back navigation flag from sessionStorage.
 * Call this after scroll restoration is complete.
 */
export function clearBackNavFlag(): void {
  if (typeof window === 'undefined') {
    return;
  }
  sessionStorage.removeItem(BACK_NAV_FLAG_KEY);
}

/** True when an explicit link click started the current client navigation. */
export function checkLinkNavFlag(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return sessionStorage.getItem(LINK_NAV_FLAG_KEY) === 'true';
}

export function clearLinkNavFlag(): void {
  if (typeof window === 'undefined') {
    return;
  }
  sessionStorage.removeItem(LINK_NAV_FLAG_KEY);
}

let leftInitialDocument = false;

/** True after a client navigation away from the URL that loaded this document. */
export function hasLeftInitialDocument(): boolean {
  return leftInitialDocument;
}

const rememberBackNavigation = (): void => {
  sessionStorage.setItem(BACK_NAV_FLAG_KEY, 'true');
};

const clearBackFlagOnLinkClick = (event: MouseEvent): void => {
  const target = event.target;
  if (!(target instanceof Element) || target.closest('a') === null) {
    return;
  }
  sessionStorage.removeItem(BACK_NAV_FLAG_KEY);
  sessionStorage.setItem(LINK_NAV_FLAG_KEY, 'true');
};

const clearLinkFlagOnPopState = (): void => {
  sessionStorage.removeItem(LINK_NAV_FLAG_KEY);
};

// Registered at load so the flag is set before a router render that runs inside the same popstate.
// A link click is a new visit, so it clears a flag left by the previous Back before that page reads it.
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', rememberBackNavigation);
  window.addEventListener('popstate', clearLinkFlagOnPopState);
  window.addEventListener('click', clearBackFlagOnLinkClick, true);
}

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const initialPathnameRef = useRef<string | null>(null);
  const [navigationType, setNavigationType] = useState<NavigationType>(null);
  const [isBackNavigation, setIsBackNavigation] = useState(false);

  useEffect(() => {
    if (initialPathnameRef.current === null) {
      initialPathnameRef.current = pathname;
      return;
    }
    if (pathname !== initialPathnameRef.current) {
      leftInitialDocument = true;
    }
  }, [pathname]);

  useEffect(() => {
    const handlePopState = () => {
      // Set sessionStorage flag synchronously for immediate detection during render
      sessionStorage.setItem(BACK_NAV_FLAG_KEY, 'true');
      // Also set React state for effects that depend on it
      setNavigationType('pop');
      setIsBackNavigation(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const clearBackNavigationFlag = useCallback(() => {
    clearBackNavFlag();
    setIsBackNavigation(false);
    setNavigationType(null);
  }, []);

  return (
    <NavigationContext.Provider
      value={{
        navigationType,
        isBackNavigation,
        clearBackNavigationFlag,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export const useNavigation = () => useContext(NavigationContext);
