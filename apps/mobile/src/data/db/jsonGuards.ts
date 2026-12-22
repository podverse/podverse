import { isPlainObject } from '@podverse/helpers';
import type {
  DTOClip,
  DTOItem,
  DTOPlaylist,
  DTOPlaylistResource,
  DTOQueue,
  DTOQueueResource,
  DTOQueueResourceAbridgedResponseData,
} from '@podverse/helpers/dto';

export const isDTOItem = (value: unknown): value is DTOItem =>
  isPlainObject(value) && typeof value.id_text === 'string';

export const isDTOPlaylist = (value: unknown): value is DTOPlaylist =>
  isPlainObject(value) && typeof value.id_text === 'string' && typeof value.id === 'number';

export const isDTOPlaylistResource = (value: unknown): value is DTOPlaylistResource =>
  isPlainObject(value) && typeof value.id === 'number' && typeof value.playlist_id === 'number';

export const isDTOQueue = (value: unknown): value is DTOQueue =>
  isPlainObject(value) &&
  typeof value.id === 'number' &&
  typeof value.id_text === 'string' &&
  typeof value.medium_id === 'number' &&
  typeof value.is_active_queue === 'boolean';

export const isDTOQueueList = (value: unknown): value is DTOQueue[] =>
  Array.isArray(value) && value.every(isDTOQueue);

export const isDTOQueueResource = (value: unknown): value is DTOQueueResource =>
  isPlainObject(value) && typeof value.id === 'number' && 'item' in value;

export const isDTOQueueResourceList = (value: unknown): value is DTOQueueResource[] =>
  Array.isArray(value) && value.every(isDTOQueueResource);

export const isDTOQueueResourceAbridged = (
  value: unknown
): value is DTOQueueResourceAbridgedResponseData =>
  isPlainObject(value) && typeof value.i === 'number' && typeof value.p === 'string';

export const isDTOQueueResourceAbridgedList = (
  value: unknown
): value is DTOQueueResourceAbridgedResponseData[] =>
  Array.isArray(value) && value.every(isDTOQueueResourceAbridged);

export const isDTOClip = (value: unknown): value is DTOClip =>
  isPlainObject(value) && typeof value.id_text === 'string' && typeof value.id === 'number';
