import { describe, expect, it } from 'vitest';

import { isDTOItem, isDTOPlaylist, isDTOQueueResource } from './jsonGuards';

describe('jsonGuards', () => {
  it('accepts stored item, playlist, and queue resource payloads with identity fields', () => {
    expect(isDTOItem({ id_text: 'item-1' })).toBe(true);
    expect(isDTOPlaylist({ id: 1, id_text: 'playlist-1' })).toBe(true);
    expect(isDTOQueueResource({ id: 1, item: {} })).toBe(true);
  });

  it('rejects payloads that are missing identity fields', () => {
    expect(isDTOItem({})).toBe(false);
    expect(isDTOPlaylist({ id_text: 'playlist-1' })).toBe(false);
    expect(isDTOQueueResource({ id: 1 })).toBe(false);
  });
});
