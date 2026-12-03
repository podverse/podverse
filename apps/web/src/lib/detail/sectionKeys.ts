import type {
  QueryParamsChannelMusicAlbumType,
  QueryParamsChannelMusicArtistType,
  QueryParamsChannelType,
  QueryParamsItemMusicType,
  QueryParamsItemType,
  QueryParamsLiveItemType,
} from '@podverse/helpers-requests';

type ChannelSectionFlags = {
  hasAbout: boolean;
  hasBoosts: boolean;
  hasPeople: boolean;
  hasPodroll: boolean;
  hasRemoteItems: boolean;
  signedIn: boolean;
};

export function podcastSectionKeys(
  input: ChannelSectionFlags & { hasSoundbites: boolean }
): QueryParamsChannelType[] {
  const keys: QueryParamsChannelType[] = ['episodes'];
  if (input.hasAbout) {
    keys.push('about');
  }
  keys.push('clips');
  if (input.hasSoundbites) {
    keys.push('soundbites');
  }
  if (input.hasPodroll) {
    keys.push('podroll');
  }
  if (input.hasRemoteItems) {
    keys.push('remote-items');
  }
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  if (input.signedIn) {
    keys.push('settings');
  }
  return keys;
}

export function albumSectionKeys(input: ChannelSectionFlags): QueryParamsChannelMusicAlbumType[] {
  const keys: QueryParamsChannelMusicAlbumType[] = ['tracks'];
  if (input.hasAbout) {
    keys.push('about');
  }
  if (input.hasPodroll) {
    keys.push('podroll');
  }
  if (input.hasRemoteItems) {
    keys.push('remote-items');
  }
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  if (input.signedIn) {
    keys.push('settings');
  }
  return keys;
}

export function artistSectionKeys(
  input: Omit<ChannelSectionFlags, 'hasRemoteItems'> & {
    hasAlbums: boolean;
    hasTracks: boolean;
  }
): QueryParamsChannelMusicArtistType[] {
  const keys: QueryParamsChannelMusicArtistType[] = [];
  if (input.hasAlbums) {
    keys.push('albums');
  }
  if (input.hasTracks) {
    keys.push('tracks');
  }
  if (input.hasAbout) {
    keys.push('about');
  }
  if (input.hasPodroll) {
    keys.push('podroll');
  }
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  if (input.signedIn) {
    keys.push('settings');
  }
  return keys;
}

export function episodeSectionKeys(input: {
  hasSummary: boolean;
  hasChapters: boolean;
  hasSoundbites: boolean;
  hasBoosts: boolean;
  hasTranscripts: boolean;
  hasPeople: boolean;
}): QueryParamsItemType[] {
  const keys: QueryParamsItemType[] = [];
  if (input.hasSummary) {
    keys.push('summary');
  }
  if (input.hasChapters) {
    keys.push('chapters');
  }
  if (input.hasSoundbites) {
    keys.push('soundbites');
  }
  keys.push('clips');
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasTranscripts) {
    keys.push('transcript');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  return keys;
}

export function trackSectionKeys(input: {
  hasSummary: boolean;
  hasTranscripts: boolean;
  hasBoosts: boolean;
  hasPeople: boolean;
}): QueryParamsItemMusicType[] {
  const keys: QueryParamsItemMusicType[] = [];
  if (input.hasSummary) {
    keys.push('summary');
  }
  if (input.hasTranscripts) {
    keys.push('transcript');
  }
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  return keys;
}

export function livestreamSectionKeys(input: {
  hasSummary: boolean;
  hasBoosts: boolean;
  hasPeople: boolean;
}): QueryParamsLiveItemType[] {
  const keys: QueryParamsLiveItemType[] = [];
  if (input.hasSummary) {
    keys.push('summary');
  }
  if (input.hasBoosts) {
    keys.push('boosts');
  }
  if (input.hasPeople) {
    keys.push('people');
  }
  return keys;
}
