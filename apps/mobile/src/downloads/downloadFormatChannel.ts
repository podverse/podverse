import type { DTOItem } from '@podverse/helpers/dto';
import { isAlbumMediumId, isArtistMediumId } from '@podverse/helpers/medium';

import { usableDownloadChannelText } from './downloadChannelIdentity';

export type DownloadFormatChannelNoun = 'album' | 'feed' | 'podcast';

/** Channel key for a remembered download format. Add by RSS uses the feed URL. */
export const downloadFormatChannelIdText = (item: DTOItem): string | null => {
  return usableDownloadChannelText(item.channel?.id_text);
};

export const downloadFormatChannelNoun = (
  channelIdText: string,
  item?: DTOItem | null
): DownloadFormatChannelNoun => {
  if (/^https?:\/\//i.test(channelIdText)) {
    return 'feed';
  }
  const mediumId = item?.channel?.medium_id ?? null;
  if (isAlbumMediumId(mediumId) || isArtistMediumId(mediumId)) {
    return 'album';
  }
  return 'podcast';
};
