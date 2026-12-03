'use client';

import { useEffect } from 'react';

/** Moves the open section off a hidden About or Summary without writing the address. */
export function useSyncHiddenSection<T extends string>(
  requested: T,
  resolved: T | null,
  commit: (next: T) => void
): void {
  useEffect(() => {
    if (resolved !== null && resolved !== requested) {
      commit(resolved);
    }
  }, [commit, requested, resolved]);
}
