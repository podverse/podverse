/**
 * org-dev-env corpus ids start at this value. Live Podcast Index ids stay below it.
 * Local test mock ids are higher still, and the directory client answers those itself.
 */
export const ORG_DEV_ENV_DIRECTORY_ID_MIN = 2_000_000_001;

export function podcastIndexDirectorySplitActive(
  directoryBaseUrl: string,
  publicBaseUrl: string | undefined
): boolean {
  return publicBaseUrl !== undefined && publicBaseUrl !== '' && publicBaseUrl !== directoryBaseUrl;
}

export function feedIdUsesLocalDirectory(feedId: number): boolean {
  return feedId >= ORG_DEV_ENV_DIRECTORY_ID_MIN;
}

export function feedUrlUsesLocalDirectory(feedUrl: string): boolean {
  try {
    const hostname = new URL(feedUrl).hostname.toLowerCase();
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}
