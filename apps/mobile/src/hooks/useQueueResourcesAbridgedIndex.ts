import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';

import type { QueueResourcesAbridgedIndex } from '@podverse/helpers/dto';
import { generateQueueResourceAbridgedIndex } from '@podverse/helpers/queue/abridged';

import { useAuth } from '../auth/AuthProvider';
import type { MobileAuthRequestContext } from '../data';
import { queueRepository } from '../data';
import { EMPTY_ABRIDGED_INDEX } from '../lib/addByRss/domain';

/** Abridged queue index for rows that have no media_file_duration column. Reloads on focus. */
export function useQueueResourcesAbridgedIndex(): QueueResourcesAbridgedIndex {
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const [index, setIndex] = useState<QueueResourcesAbridgedIndex>(EMPTY_ABRIDGED_INDEX);

  useFocusEffect(
    useCallback(() => {
      if (status !== 'authenticated') {
        setIndex(EMPTY_ABRIDGED_INDEX);
        return undefined;
      }

      let isCurrent = true;
      const context: MobileAuthRequestContext = {
        accessToken,
        clearSession,
        refreshToken,
        setTokens,
      };

      void (async () => {
        try {
          const rows = await queueRepository.getAbridgedIndex(context);
          if (!isCurrent) {
            return;
          }
          setIndex(generateQueueResourceAbridgedIndex(rows));
        } catch {
          if (isCurrent) {
            setIndex(EMPTY_ABRIDGED_INDEX);
          }
        }
      })();

      return () => {
        isCurrent = false;
      };
    }, [accessToken, clearSession, refreshToken, setTokens, status])
  );

  return index;
}
