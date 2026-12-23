import { describe, expect, it } from 'vitest';

import {
  ADD_TO_PLAYLIST_CREATE_ROUTE,
  ADD_TO_PLAYLIST_LIBRARY_TAB,
  ADD_TO_PLAYLIST_ROOT_ROUTE,
  playlistCreateNavigationTarget,
  playlistCreateRouteAvailable,
} from './addToPlaylistNavigation';

describe('addToPlaylistNavigation', () => {
  it('uses the local PlaylistCreate route when the content stack has it', () => {
    const routeNames = ['LibraryHub', ADD_TO_PLAYLIST_CREATE_ROUTE];

    expect(playlistCreateRouteAvailable(routeNames)).toBe(true);
    expect(playlistCreateNavigationTarget(routeNames)).toEqual({
      name: ADD_TO_PLAYLIST_CREATE_ROUTE,
    });
  });

  it('opens PlaylistCreate through My Library from the full-player root stack', () => {
    const routeNames = [ADD_TO_PLAYLIST_ROOT_ROUTE, 'FullPlayer'];

    expect(playlistCreateRouteAvailable(routeNames)).toBe(true);
    expect(playlistCreateNavigationTarget(routeNames)).toEqual({
      name: ADD_TO_PLAYLIST_ROOT_ROUTE,
      params: {
        screen: ADD_TO_PLAYLIST_LIBRARY_TAB,
        params: { screen: ADD_TO_PLAYLIST_CREATE_ROUTE },
      },
    });
  });

  it('returns no target when neither route host exists', () => {
    expect(playlistCreateRouteAvailable(['FullPlayer'])).toBe(false);
    expect(playlistCreateNavigationTarget(['FullPlayer'])).toBeNull();
  });
});
