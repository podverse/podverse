import { useEffect, useRef, useState } from 'react';

import type { DTOPlaybackResourceRef } from '@podverse/helpers/accountPlaybackStream';
import type { DTOChannel, DTOItem } from '@podverse/helpers/dto';

import { requestWithMobileAuthRefresh, useAuth } from '../../auth';
import type { AuthRequestDeps } from '../../auth/authRequestWithRefresh';
import type { CrossDevicePlayerDisplay } from '../../playback/crossDevice/crossDevicePlayerDisplay';

export type RemoteDirectoryBoostRecords = {
  channel: DTOChannel | null;
  item: DTOItem | null;
};

const EMPTY_RECORDS: RemoteDirectoryBoostRecords = { channel: null, item: null };

const itemIdTextFromClipOrSoundbite = (
  value: { item?: { id_text?: string | null } | null } | null
): string | null => {
  const idText = value?.item?.id_text;
  if (typeof idText !== 'string' || idText.trim() === '') {
    return null;
  }
  return idText;
};

const remoteDirectoryRefKey = (ref: DTOPlaybackResourceRef | null): string | null => {
  if (ref === null) {
    return null;
  }
  switch (ref.kind) {
    case 'item':
      return `item:${ref.item_id_text}`;
    case 'clip':
      return `clip:${ref.clip_id_text}`;
    case 'soundbite':
      return `soundbite:${ref.item_soundbite_id_text}`;
    case 'add_by_rss':
      return `add_by_rss:${ref.add_by_rss_hash_id}`;
    default: {
      const unhandled: never = ref;
      void unhandled;
      return null;
    }
  }
};

const loadItemAndChannel = async (
  auth: AuthRequestDeps,
  itemIdText: string
): Promise<RemoteDirectoryBoostRecords | null> => {
  const item = await requestWithMobileAuthRefresh(auth, async (api) =>
    api.reqItemGetByIdOrIdText(itemIdText)
  );
  const channel = await requestWithMobileAuthRefresh(auth, async (api) =>
    api.reqChannelGetByIdOrIdText(item.channel_id)
  );
  return { channel, item };
};

const loadRemoteDirectoryRecords = async (
  auth: AuthRequestDeps,
  ref: DTOPlaybackResourceRef
): Promise<RemoteDirectoryBoostRecords | null> => {
  switch (ref.kind) {
    case 'add_by_rss':
      return null;
    case 'item':
      return loadItemAndChannel(auth, ref.item_id_text);
    case 'clip': {
      const clip = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqClipGet(ref.clip_id_text)
      );
      const itemIdText = itemIdTextFromClipOrSoundbite(clip);
      if (itemIdText === null) {
        return null;
      }
      return loadItemAndChannel(auth, itemIdText);
    }
    case 'soundbite': {
      const soundbite = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqItemSoundbiteGet(ref.item_soundbite_id_text)
      );
      const itemIdText = itemIdTextFromClipOrSoundbite(soundbite);
      if (itemIdText === null) {
        return null;
      }
      return loadItemAndChannel(auth, itemIdText);
    }
    default: {
      const unhandled: never = ref;
      void unhandled;
      return null;
    }
  }
};

/**
 * Channel and item records for a directory item another device is playing. Add by RSS stays
 * on the mapped-feed path. Boost stays hidden until these records load.
 */
export function useRemoteDirectoryBoostRecords(
  display: CrossDevicePlayerDisplay
): RemoteDirectoryBoostRecords {
  const { accessToken, clearSession, refreshToken, setTokens } = useAuth();
  const remoteRef = display.kind === 'remote' ? display.resource.ref : null;
  const remoteKey = remoteDirectoryRefKey(remoteRef);
  const remoteRefHolder = useRef(remoteRef);
  remoteRefHolder.current = remoteRef;

  const [records, setRecords] = useState<RemoteDirectoryBoostRecords>(EMPTY_RECORDS);

  useEffect(() => {
    const ref = remoteRefHolder.current;
    if (ref === null || ref.kind === 'add_by_rss') {
      setRecords(EMPTY_RECORDS);
      return;
    }
    let isCurrent = true;
    setRecords(EMPTY_RECORDS);
    void loadRemoteDirectoryRecords({ accessToken, clearSession, refreshToken, setTokens }, ref)
      .then((loaded) => {
        if (!isCurrent) {
          return;
        }
        setRecords(loaded === null ? EMPTY_RECORDS : loaded);
      })
      .catch(() => {
        if (!isCurrent) {
          return;
        }
        setRecords(EMPTY_RECORDS);
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, clearSession, refreshToken, remoteKey, setTokens]);

  return records;
}
