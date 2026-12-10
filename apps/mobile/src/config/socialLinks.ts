import { getSafeLinkHref } from '@podverse/helpers';

export const MOBILE_SOCIAL_LINK_KEYS = ['github', 'discord', 'mastodon', 'x', 'matrix'] as const;

export type MobileSocialLinkKey = (typeof MOBILE_SOCIAL_LINK_KEYS)[number];

export type MobileSocialLink = {
  key: MobileSocialLinkKey;
  url: string;
};

/** Public Podverse links used when a build has not set its own. */
export const PODVERSE_SOCIAL_LINKS: Record<MobileSocialLinkKey, string> = {
  github: 'https://github.com/podverse',
  discord: 'https://discord.gg/6HkyNKR',
  mastodon: 'https://podcastindex.social/web/@podverse',
  x: 'https://x.com/podverse',
  matrix: 'https://matrix.to/#/#podverse-space:matrix.org',
};

/**
 * A configured http(s) address replaces the built-in link. Unset or invalid keeps the built-in
 * link so About still has somewhere to go.
 */
export function resolveMobileSocialUrl(configured: string | undefined, fallback: string): string {
  const trimmed = configured?.trim() ?? '';
  if (trimmed === '') {
    return fallback;
  }
  const safe = getSafeLinkHref(trimmed);
  if (
    safe === undefined ||
    (safe.startsWith('http://') === false && safe.startsWith('https://') === false)
  ) {
    return fallback;
  }
  return safe;
}

/** GitHub, then Discord, Mastodon, X, and Matrix. */
export function getMobileSocialLinksFromEnv(): MobileSocialLink[] {
  const configured: Record<MobileSocialLinkKey, string | undefined> = {
    github: process.env.EXPO_PUBLIC_SOCIAL_GITHUB,
    discord: process.env.EXPO_PUBLIC_SOCIAL_DISCORD,
    mastodon: process.env.EXPO_PUBLIC_SOCIAL_ACTIVITY_PUB,
    x: process.env.EXPO_PUBLIC_SOCIAL_X,
    matrix: process.env.EXPO_PUBLIC_SOCIAL_MATRIX,
  };

  return MOBILE_SOCIAL_LINK_KEYS.map((key) => ({
    key,
    url: resolveMobileSocialUrl(configured[key], PODVERSE_SOCIAL_LINKS[key]),
  }));
}
