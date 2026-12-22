import type { DTOChannel, DTOClip, DTOItem, DTOItemSoundbite } from '@podverse/helpers';

import type { ModalShare } from '../../contexts/Modals';
import { defaultModalShare } from '../../contexts/Modals';

type OpenPlaylistItemShareModalInput = {
  channel: DTOChannel;
  item: DTOItem | null;
  clip?: DTOClip | null;
  item_soundbite?: DTOItemSoundbite | null;
  playlist_id_text: string;
  playlist_item_id_text: string;
};

export function buildPlaylistItemShareModalState(
  input: OpenPlaylistItemShareModalInput
): ModalShare {
  return {
    ...defaultModalShare,
    channel: input.channel,
    item: input.item,
    clip: input.clip ?? null,
    item_chapter: null,
    item_soundbite: input.item_soundbite ?? null,
    playlist: {
      id: 0,
      id_text: input.playlist_id_text,
      sharable_status_id: 1,
      is_default_likes: false,
      item_count: 0,
      medium_id: input.channel.medium_id,
      last_updated: '',
    },
    playlist_item: input.playlist_item_id_text,
  };
}
