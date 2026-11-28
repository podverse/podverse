import type { RemoteItemDto } from '@podverse/helpers';
import { DATABASE_CONSTANTS, getMediumEnumValue } from '@podverse/helpers';
import { isValidHttpUrl } from '@podverse/helpers-validation';

type RemoteItemFieldSource = {
  feedGuid: string;
  feedUrl?: string | null;
  itemGuid?: string | null;
  title?: string | null;
  medium?: string | null;
};

export function compatRemoteItemFieldDto(remote: RemoteItemFieldSource): RemoteItemDto {
  return {
    feed_guid: remote.feedGuid.slice(0, DATABASE_CONSTANTS.varchar_guid),
    feed_url:
      (isValidHttpUrl(remote.feedUrl) &&
        remote.feedUrl?.slice(0, DATABASE_CONSTANTS.varchar_url)) ||
      null,
    item_guid: remote.itemGuid?.slice(0, DATABASE_CONSTANTS.varchar_uri) ?? null,
    title: remote.title?.slice(0, DATABASE_CONSTANTS.varchar_normal) ?? null,
    medium_id: remote.medium ? getMediumEnumValue(remote.medium) : null,
  };
}
