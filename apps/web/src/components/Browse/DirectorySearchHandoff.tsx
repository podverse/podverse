'use client';

import type { ReactNode } from 'react';
import { createContext, useContext } from 'react';

import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';

export type DirectorySearchHandoff = {
  medium: QueryParamsPodcastIndexSearchMedium | null;
  /** The term the directory list is showing. Empty until that search has settled. */
  query: string;
};

const DirectorySearchHandoffContext = createContext<DirectorySearchHandoff | null>(null);

export function DirectorySearchHandoffProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: DirectorySearchHandoff;
}) {
  return (
    <DirectorySearchHandoffContext.Provider value={value}>
      {children}
    </DirectorySearchHandoffContext.Provider>
  );
}

export function useDirectorySearchHandoff(): DirectorySearchHandoff | null {
  return useContext(DirectorySearchHandoffContext);
}

/** True once a directory search that can open global search has settled and is not loading. */
export function useDirectoryGlobalSearchOffer(isLoading: boolean): boolean {
  const handoff = useDirectorySearchHandoff();
  return handoff !== null && handoff.medium !== null && handoff.query.length > 0 && !isLoading;
}
