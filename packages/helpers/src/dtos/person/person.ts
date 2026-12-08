import type {
  RecommendationNotice,
  RecommendationPersonSource,
} from '../../lib/recommendationSection.js';

export type DTOPerson = {
  id_text: string;
  display_name: string;
  summary: string | null;
  list_image_url: string | null;
  item_appearance_count: number;
  channel_cast_count: number;
  latest_appearance_at: string | null;
  /**
   * Public shows this person appears on, most appearances first.
   * A followed-people row saved before this field has none; treat that as no line.
   */
  top_channel_titles?: string[];
  is_followed?: boolean;
  counts?: DTOPersonContentCounts;
};

export type DTOPersonContentCounts = {
  podcasts: number;
  episodes: number;
  albums: number;
  tracks: number;
  artists: number;
  livestreams: number;
};

export type DTOPersonAppearance = {
  id_text: string;
  display_name: string;
  item_count: number;
  img: string | null;
  /** Titles this person has held on the channel, most frequent first. */
  roles: string[];
};

/** Every title one person has held on one channel, most frequent first. */
export type DTOChannelPersonRoles = {
  id_text: string;
  roles: string[];
};

export type DTOPersonChannel = {
  id_text: string;
  title: string | null;
  medium_id: number;
  image_url: string | null;
  role: string | null;
  item_count: number;
};

/** One recommended person. `strength` is the 1–5 mark for that listener. */
export type DTOPersonRecommendation = {
  person: DTOPerson;
  strength: number;
};

export type DTORecommendationPersonSection = {
  source: RecommendationPersonSource;
  items: DTOPersonRecommendation[];
  empty_reason: RecommendationPersonSource | null;
};

export type DTOPersonRecommendationList = {
  items: DTOPersonRecommendation[];
  sections: DTORecommendationPersonSection[];
  notice: RecommendationNotice | null;
};

export const PERSON_CONTENT_CHIPS = [
  'podcasts',
  'episodes',
  'albums',
  'tracks',
  'artists',
  'livestreams',
] as const;

export type PersonContentChip = (typeof PERSON_CONTENT_CHIPS)[number];

export function isPersonContentChip(value: string): value is PersonContentChip {
  return PERSON_CONTENT_CHIPS.some((chip) => chip === value);
}
