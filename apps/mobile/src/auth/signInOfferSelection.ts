import {
  ADD_BY_RSS_FEED_LIMIT_UNLIMITED,
  DEFAULT_MAX_ADD_BY_RSS_FEEDS,
  DEFAULT_MAX_FOLLOWS,
  FOLLOW_LIMIT_UNLIMITED,
  readStoredFollowCap,
} from '@podverse/helpers';

/** `null` room is unlimited. A limited room is how many more ids may be selected. */
export type SignInCap = { kind: 'unlimited' } | { kind: 'limited'; cap: number };

export function followCapFromStored(stored: number | null | undefined): SignInCap {
  const value = readStoredFollowCap(stored);
  if (value === FOLLOW_LIMIT_UNLIMITED) {
    return { kind: 'unlimited' };
  }
  if (value === null || value < 0) {
    return { kind: 'limited', cap: DEFAULT_MAX_FOLLOWS };
  }
  return { kind: 'limited', cap: value };
}

export function addByRssCapFromStored(stored: number | null | undefined): SignInCap {
  if (stored === ADD_BY_RSS_FEED_LIMIT_UNLIMITED) {
    return { kind: 'unlimited' };
  }
  if (stored === null || stored === undefined || !Number.isInteger(stored) || stored < 0) {
    return { kind: 'limited', cap: DEFAULT_MAX_ADD_BY_RSS_FEEDS };
  }
  return { kind: 'limited', cap: stored };
}

/**
 * `null` when the cap is unlimited. Otherwise the room left after follows already on the account.
 */
export function signInOfferRoom(cap: SignInCap, alreadyFollowed: number): number | null {
  if (cap.kind === 'unlimited') {
    return null;
  }
  return Math.max(0, cap.cap - Math.max(0, alreadyFollowed));
}

export function initialSignInOfferSelection(ids: readonly string[], room: number | null): string[] {
  if (room === null) {
    return [...ids];
  }
  return ids.slice(0, room);
}

export function nextSignInOfferBulkSelection(input: {
  idsInOrder: readonly string[];
  selected: readonly string[];
  room: number | null;
}): string[] {
  if (input.selected.length > 0) {
    return [];
  }
  return initialSignInOfferSelection(input.idsInOrder, input.room);
}

export function signInOfferRemaining(room: number | null, selectedCount: number): number | null {
  if (room === null) {
    return null;
  }
  return Math.max(0, room - selectedCount);
}

export function toggleSignInOfferId(input: {
  id: string;
  idsInOrder: readonly string[];
  room: number | null;
  selected: readonly string[];
}): string[] {
  const selected = new Set(input.selected);
  if (selected.has(input.id)) {
    selected.delete(input.id);
    return input.idsInOrder.filter((id) => selected.has(id));
  }
  if (input.room !== null && input.selected.length >= input.room) {
    return input.idsInOrder.filter((id) => selected.has(id));
  }
  selected.add(input.id);
  return input.idsInOrder.filter((id) => selected.has(id));
}
