import { describe, expect, it } from 'vitest';

import { LAPSED_MEMBERSHIP_COMPARISON_ROWS } from './lapsedMembershipComparison.js';

const EXPECTED_ROWS = [
  { id: 'subscribe', expired: true, active: true },
  { id: 'follows', expired: true, active: true },
  { id: 'downloads', expired: true, active: true },
  { id: 'queue_keep', expired: true, active: true },
  { id: 'add_by_rss_phone', expired: true, active: true },
  { id: 'queue_add', expired: false, active: true },
  { id: 'mark_played', expired: false, active: true },
  { id: 'listening_sync', expired: false, active: true },
  { id: 'add_by_rss_web', expired: false, active: true },
  { id: 'playlists', expired: false, active: true },
  { id: 'clips', expired: false, active: true },
  { id: 'notifications', expired: false, active: true },
  { id: 'auto_download_push', expired: false, active: true },
  { id: 'api_keys', expired: false, active: true },
] as const;

describe('LAPSED_MEMBERSHIP_COMPARISON_ROWS', () => {
  it('lists fourteen unique rows in order, with the expired and active marks', () => {
    expect(LAPSED_MEMBERSHIP_COMPARISON_ROWS).toHaveLength(14);

    const ids = LAPSED_MEMBERSHIP_COMPARISON_ROWS.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(EXPECTED_ROWS.map((row) => row.id));

    const rowById = new Map(LAPSED_MEMBERSHIP_COMPARISON_ROWS.map((row) => [row.id, row]));
    expect(rowById.get('subscribe')).toEqual({ id: 'subscribe', expired: true, active: true });
    expect(rowById.get('queue_add')).toEqual({ id: 'queue_add', expired: false, active: true });
    expect(rowById.get('add_by_rss_web')).toEqual({
      id: 'add_by_rss_web',
      expired: false,
      active: true,
    });
    expect(rowById.get('api_keys')).toEqual({ id: 'api_keys', expired: false, active: true });
    expect(LAPSED_MEMBERSHIP_COMPARISON_ROWS).toEqual(EXPECTED_ROWS);
  });
});
