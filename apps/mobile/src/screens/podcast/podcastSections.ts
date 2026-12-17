import type { BoostEligibilityChannel } from '@podverse/v4v-metaboost';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import type { ChannelItemSort } from '../../data/repositories/channelItemsRepository';
import { channelItemsRepository } from '../../data/repositories/channelItemsRepository';
import type { PodcastDetailSort, PodcastTab } from '../../prefs/detailListPrefs';
import { PODCAST_TABS } from '../../prefs/detailListPrefs';

export type PodcastSectionChannel = BoostEligibilityChannel & {
  channel_fundings?: readonly unknown[] | null;
  channel_persons?: readonly unknown[] | null;
  person_appearance_count?: number | null;
  channel_podroll?: {
    channel_podroll_remote_items?: readonly unknown[] | null;
  } | null;
  channel_remote_items?: readonly unknown[] | null;
};

export const PODCAST_SECTION_LABEL_KEYS: Record<PodcastTab, string> = {
  about: 'info.about',
  boosts: 'value.boost',
  clips: 'features.clip.clips',
  downloaded: 'features.download.downloaded',
  episodes: 'media.podcast.episodes',
  funding: 'info.funding',
  people: 'info.people.people',
  podroll: 'info.podroll',
  remote_items: 'info.remote_items',
  soundbites: 'info.soundbite.official_clips',
};

/** Sections whose rows are ordered, so a sort control has something to act on. */
const SORTABLE_SECTIONS: readonly PodcastTab[] = ['episodes', 'clips'];

/** Sections whose rows carry titles the client can filter locally by title. */
const FILTERABLE_SECTIONS: readonly PodcastTab[] = ['episodes', 'soundbites', 'downloaded'];

/** Always offered. An empty list is a real answer, not a reason to hide the chip. */
const ALWAYS_ON_PODCAST_SECTIONS: ReadonlySet<PodcastTab> = new Set([
  'clips',
  'downloaded',
  'episodes',
]);

export const isSortableSection = (section: PodcastTab): boolean =>
  SORTABLE_SECTIONS.includes(section);

export const isFilterableSection = (section: PodcastTab): boolean =>
  FILTERABLE_SECTIONS.includes(section);

export const channelHasPodroll = (channel: PodcastSectionChannel | null): boolean => {
  return (channel?.channel_podroll?.channel_podroll_remote_items?.length ?? 0) > 0;
};

export const channelHasRemoteItems = (channel: PodcastSectionChannel | null): boolean => {
  return (channel?.channel_remote_items?.length ?? 0) > 0;
};

export const channelHasFunding = (channel: PodcastSectionChannel | null): boolean => {
  return (channel?.channel_fundings?.length ?? 0) > 0;
};

export const channelHasPeople = (channel: PodcastSectionChannel | null): boolean => {
  return (channel?.channel_persons?.length ?? 0) > 0 || (channel?.person_appearance_count ?? 0) > 0;
};

export const channelHasBoosts = (channel: PodcastSectionChannel | null): boolean => {
  return (
    channel !== null &&
    getBoostEligibilityForContent({ channel, valueForValueEnabled: true }).canShowBoostMessagesTab
  );
};

/**
 * Which sections this podcast can offer.
 *
 * Episodes, Downloaded, and Clips are always answerable. About is offered when the channel has
 * description prose or an RSS or website link. Official clips, Podroll, and
 * Remote Items sit after those and appear from cached evidence, then from the channel DTO /
 * stored episodes once those have been read. Boosts sits immediately before Funding when this
 * channel's MetaBoost eligibility exposes a public message list. Funding appears when this
 * channel has funding rows. People follows Funding when this channel has people. Channel
 * settings are the gear on the channel header, not a chip. The optional sort / category
 * trailing chip may follow the last content chip.
 */
export const resolvePodcastSections = ({
  channel,
  hasSoundbites,
  includeAbout = true,
  previewHasBoosts,
  previewHasFunding,
  previewHasPeople,
  previewHasPodroll,
  previewHasRemoteItems,
  valueForValueEnabled,
}: {
  channel: PodcastSectionChannel | null;
  hasSoundbites: boolean;
  includeAbout?: boolean;
  previewHasBoosts?: boolean;
  previewHasFunding?: boolean;
  previewHasPeople?: boolean;
  previewHasPodroll?: boolean;
  previewHasRemoteItems?: boolean;
  valueForValueEnabled: boolean;
}): PodcastTab[] => {
  const hasPodroll = channel !== null ? channelHasPodroll(channel) : previewHasPodroll === true;
  const hasRemoteItems =
    channel !== null ? channelHasRemoteItems(channel) : previewHasRemoteItems === true;
  const hasBoosts =
    valueForValueEnabled &&
    (channel !== null ? channelHasBoosts(channel) : previewHasBoosts === true);
  const hasFunding = channel !== null ? channelHasFunding(channel) : previewHasFunding === true;
  const hasPeople = channel !== null ? channelHasPeople(channel) : previewHasPeople === true;

  return PODCAST_TABS.filter((section) => {
    if (section === 'about') {
      return includeAbout;
    }
    if (ALWAYS_ON_PODCAST_SECTIONS.has(section)) {
      return true;
    }
    if (section === 'soundbites') {
      return hasSoundbites;
    }
    if (section === 'podroll') {
      return hasPodroll;
    }
    if (section === 'remote_items') {
      return hasRemoteItems;
    }
    if (section === 'boosts') {
      return hasBoosts;
    }
    if (section === 'funding') {
      return hasFunding;
    }
    if (section === 'people') {
      return hasPeople;
    }
    return false;
  });
};

/**
 * Translate a channel sort into one the stored window can honour.
 *
 * `top` has no local answer: popularity is ranked by the server and nothing in the stored window
 * records it, so offline it reads in the order the device already has rather than pretending to a
 * ranking it cannot compute.
 */
export const toStoredItemSort = (sort: PodcastDetailSort): ChannelItemSort =>
  sort === 'oldest' ? 'oldest' : 'recent';

/**
 * Whether this podcast's publisher has marked clips in the episodes already on the device.
 *
 * Read from storage rather than requested, so the chip row settles without a second network call
 * and answers the same way offline. A missing soundbites list reads as none rather than throwing
 * on a channel the user can otherwise browse.
 */
export const readHasStoredSoundbites = async (channelIdText: string): Promise<boolean> => {
  const stored = await channelItemsRepository.listByChannel(channelIdText, { sort: 'recent' });
  return stored.some((item) => (item.item_soundbites?.length ?? 0) > 0);
};
