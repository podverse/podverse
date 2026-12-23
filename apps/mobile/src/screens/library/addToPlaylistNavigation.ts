/** Mirrors `LIBRARY_STACK_ROUTES.PlaylistCreate` / `ROOT_STACK_ROUTES.MainTabs` without importing the navigator tree. */
export const ADD_TO_PLAYLIST_CREATE_ROUTE = 'PlaylistCreate';
export const ADD_TO_PLAYLIST_ROOT_ROUTE = 'MainTabs';
export const ADD_TO_PLAYLIST_LIBRARY_TAB = 'My Library';

export type PlaylistCreateNavigationTarget = {
  name: string;
  params?: {
    screen: string;
    params: { screen: string };
  };
};

/**
 * Playlist creation is local to the content stacks. The full player lives on the root stack, so
 * it reaches the same screen through the My Library tab instead.
 */
export function playlistCreateRouteAvailable(routeNames: readonly string[]): boolean {
  return (
    routeNames.includes(ADD_TO_PLAYLIST_CREATE_ROUTE) ||
    routeNames.includes(ADD_TO_PLAYLIST_ROOT_ROUTE)
  );
}

export function playlistCreateNavigationTarget(
  routeNames: readonly string[]
): PlaylistCreateNavigationTarget | null {
  if (routeNames.includes(ADD_TO_PLAYLIST_CREATE_ROUTE)) {
    return { name: ADD_TO_PLAYLIST_CREATE_ROUTE };
  }
  if (routeNames.includes(ADD_TO_PLAYLIST_ROOT_ROUTE)) {
    return {
      name: ADD_TO_PLAYLIST_ROOT_ROUTE,
      params: {
        screen: ADD_TO_PLAYLIST_LIBRARY_TAB,
        params: { screen: ADD_TO_PLAYLIST_CREATE_ROUTE },
      },
    };
  }
  return null;
}
