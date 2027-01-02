import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { createContext, useContext, useState } from 'react';

import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';

import type { QueueResourceStoredKeys } from '../lib/queue/queuePlaybackWrite';
import {
  emptyQueueResourceStoredKeys,
  queueResourceStoredKeysFromIndex,
} from '../lib/queue/queuePlaybackWrite';

type QueueResourcesAbridgedContextType = {
  queueResourcesAbridgedIndex: QueueResourcesAbridgedIndex;
  setQueueResourcesAbridgedIndex: (val: QueueResourcesAbridgedIndex) => void;
  serverKnownQueueResourceKeys: QueueResourceStoredKeys;
  setServerKnownQueueResourceKeys: Dispatch<SetStateAction<QueueResourceStoredKeys>>;
};

export const QueueResourcesAbridgedIndexContext = createContext<QueueResourcesAbridgedContextType>({
  queueResourcesAbridgedIndex: {
    items: {},
    clips: {},
    item_soundbites: {},
    add_by_rss_resource_datas: {},
  },
  setQueueResourcesAbridgedIndex: () => {},
  serverKnownQueueResourceKeys: emptyQueueResourceStoredKeys(),
  setServerKnownQueueResourceKeys: () => {},
});

type QueueResourcesAbridgedIndexProviderProps = {
  children: ReactNode;
  ssrQueueResourcesAbridgedIndex: QueueResourcesAbridgedIndex | null;
};

export const QueueResourcesAbridgedIndexProvider = ({
  children,
  ssrQueueResourcesAbridgedIndex,
}: QueueResourcesAbridgedIndexProviderProps) => {
  const defaultIndex = {
    items: {},
    clips: {},
    item_soundbites: {},
    add_by_rss_resource_datas: {},
  };

  const [queueResourcesAbridgedIndex, setQueueResourcesAbridgedIndex] =
    useState<QueueResourcesAbridgedIndex>(ssrQueueResourcesAbridgedIndex || defaultIndex);
  const [serverKnownQueueResourceKeys, setServerKnownQueueResourceKeys] =
    useState<QueueResourceStoredKeys>(() =>
      ssrQueueResourcesAbridgedIndex
        ? queueResourceStoredKeysFromIndex(ssrQueueResourcesAbridgedIndex)
        : emptyQueueResourceStoredKeys()
    );

  return (
    <QueueResourcesAbridgedIndexContext.Provider
      value={{
        queueResourcesAbridgedIndex,
        setQueueResourcesAbridgedIndex,
        serverKnownQueueResourceKeys,
        setServerKnownQueueResourceKeys,
      }}
    >
      {children}
    </QueueResourcesAbridgedIndexContext.Provider>
  );
};

export function useQueueResourcesAbridgedIndex() {
  const ctx = useContext(QueueResourcesAbridgedIndexContext);
  if (!ctx) {
    throw new Error(
      'useQueueResourcesAbridgedIndex must be used within a QueueResourcesAbridgedIndexProvider'
    );
  }
  return ctx;
}
