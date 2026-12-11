import { describe, expect, it } from 'vitest';

import { nextPlaylistMembership } from './playlistMembership';

describe('nextPlaylistMembership', () => {
  it('checks the row and raises the count when the resource is absent', () => {
    expect(nextPlaylistMembership(4, false)).toEqual({ contained: true, itemCount: 5 });
  });

  it('clears the check and lowers the count when the resource is present', () => {
    expect(nextPlaylistMembership(1, true)).toEqual({ contained: false, itemCount: 0 });
  });

  it('does not take the count below zero', () => {
    expect(nextPlaylistMembership(0, true)).toEqual({ contained: false, itemCount: 0 });
  });
});
