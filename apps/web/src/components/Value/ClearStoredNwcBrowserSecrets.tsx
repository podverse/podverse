'use client';

import { useEffect } from 'react';

import { clearStoredNwcBrowserSecrets } from '../../utils/value/clearStoredNwcBrowserSecrets';

/** Drops leftover NWC secrets on this browser. It never reads them. */
export function ClearStoredNwcBrowserSecrets() {
  useEffect(() => {
    clearStoredNwcBrowserSecrets();
  }, []);
  return null;
}
