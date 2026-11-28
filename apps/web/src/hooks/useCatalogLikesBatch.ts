'use client';

import { useCallback, useEffect, useState } from 'react';

import { useAccount } from '../contexts/Account';
import { getApiRequestService } from '../factories/apiRequestService';

export function useCatalogLikesBatch(kind: 'item' | 'clip', idTexts: string[]) {
  const { loggedInAccount } = useAccount();
  const [likedSet, setLikedSet] = useState<Set<string>>(new Set());
  const [isBatchLoading, setIsBatchLoading] = useState(false);
  // Primitive key so the batch effect can depend on stable values (avoids re-running when
  // the parent passes a new array ref each render for the same ids).
  const idBatchKey = idTexts.length > 0 ? [...idTexts].sort().join('\u0001') : '';

  useEffect(() => {
    if (!loggedInAccount || idBatchKey === '') {
      setLikedSet((prev) => (prev.size === 0 ? prev : new Set()));
      setIsBatchLoading(false);
      return;
    }

    const ids = idBatchKey.split('\u0001');
    let cancelled = false;
    setIsBatchLoading(true);
    (async () => {
      const res = await getApiRequestService().reqPlaylistLikesMembership(
        kind === 'item' ? { item_id_texts: ids } : { clip_id_texts: ids }
      );
      if (cancelled) {
        return;
      }
      setLikedSet(new Set(kind === 'item' ? res.item_id_texts : res.clip_id_texts));
      setIsBatchLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [idBatchKey, loggedInAccount]);

  const isLiked = useCallback(
    (idText: string) => !isBatchLoading && likedSet.has(idText),
    [isBatchLoading, likedSet]
  );

  const toggle = useCallback(
    async (idText: string) => {
      if (!loggedInAccount) {
        return;
      }
      const was = likedSet.has(idText);
      setLikedSet((s) => {
        const n = new Set(s);
        if (was) {
          n.delete(idText);
        } else {
          n.add(idText);
        }
        return n;
      });
      try {
        const api = getApiRequestService();
        const r =
          kind === 'item'
            ? await api.reqPlaylistToggleLike({
                resource_type: 'item',
                item_id_text: idText,
              })
            : await api.reqPlaylistToggleLike({
                resource_type: 'clip',
                clip_id_text: idText,
              });
        setLikedSet((s) => {
          const n = new Set(s);
          if (r.liked) {
            n.add(idText);
          } else {
            n.delete(idText);
          }
          return n;
        });
      } catch {
        setLikedSet((s) => {
          const n = new Set(s);
          if (was) {
            n.add(idText);
          } else {
            n.delete(idText);
          }
          return n;
        });
      }
    },
    [loggedInAccount, likedSet]
  );

  return { isLiked, toggle, isBatchLoading, likedSet };
}
