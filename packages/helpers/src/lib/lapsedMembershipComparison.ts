export type LapsedComparisonRowId =
  | 'subscribe'
  | 'follows'
  | 'downloads'
  | 'queue_keep'
  | 'add_by_rss_phone'
  | 'queue_add'
  | 'mark_played'
  | 'listening_sync'
  | 'add_by_rss_web'
  | 'playlists'
  | 'clips'
  | 'notifications'
  | 'auto_download_push'
  | 'api_keys';

export type LapsedComparisonRow = {
  id: LapsedComparisonRowId;
  expired: boolean;
  active: boolean;
};

/**
 * What an expired Trial or Premium keeps, beside an active Trial or Premium.
 * A cell is a check or empty.
 */
export const LAPSED_MEMBERSHIP_COMPARISON_ROWS: readonly LapsedComparisonRow[] = [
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
];
