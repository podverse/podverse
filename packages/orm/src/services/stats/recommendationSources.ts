import { AppDataSourceReadWrite } from '@orm/db/index.js';
import { Channel } from '@orm/entities/channel/channel.js';
import { PERSON_TOP_CHANNEL_TITLES_SELECT } from '@orm/services/person/person.js';
import type { EntityManager } from 'typeorm';
import { In } from 'typeorm';

import type {
  DTOAccountRecommendation,
  DTOAccountRecommendationList,
  DTOAccountTasteProfileChannel,
  DTOPersonRecommendation,
  DTOPersonRecommendationList,
  DTORecommendationPersonSection,
  DTORecommendationShowSection,
  RecommendationNotice,
  RecommendationShowChip,
} from '@podverse/helpers';
import {
  MediumEnum,
  RECOMMENDATION_MEDIUM_IDS,
  RECOMMENDATION_PERSON_SOURCES,
  RECOMMENDATION_SOURCE_LIMIT,
  recommendationShowSourceFromCode,
  recommendationShowSourcesForChip,
  recommendationStrength,
} from '@podverse/helpers';

/**
 * Show recommendations that do not need the listener graph: podroll, shared credits, and
 * category popularity. Callers pass channel ids. This file does not read the
 * account-to-listener mapping.
 */

const PODCAST_MEDIUM_IDS = `${MediumEnum.Podcast}, ${MediumEnum.PodcastL}`;
const ALBUM_MEDIUM_IDS = `${MediumEnum.Music}, ${MediumEnum.MusicL}`;
const ARTIST_MEDIUM_ID = `${MediumEnum.PublisherMusic}`;

const EFFECTIVE_WEIGHT = `COALESCE(weight_override, LEAST(5, 1 + listen_count / 5))::double precision`;

function excludedFromListener(channelSql: string, listenerSql: string): string {
  return `
    AND NOT EXISTS (
      SELECT 1 FROM stats_taste_profile taste
      WHERE taste.listener_id = ${listenerSql} AND taste.channel_id = ${channelSql}
    )
    AND NOT EXISTS (
      SELECT 1 FROM stats_taste_profile_hidden hidden
      WHERE hidden.listener_id = ${listenerSql} AND hidden.channel_id = ${channelSql}
    )
    AND NOT EXISTS (
      SELECT 1 FROM stats_channel_hidden channel_hidden
      WHERE channel_hidden.listener_id = ${listenerSql} AND channel_hidden.channel_id = ${channelSql}
    )
    AND NOT EXISTS (
      SELECT 1 FROM stats_recommendation existing
      WHERE existing.listener_id = ${listenerSql} AND existing.channel_id = ${channelSql}
    )`;
}

const CHIP_CASE = `CASE
  WHEN channel.medium_id IN (${PODCAST_MEDIUM_IDS}) THEN 'podcasts'
  WHEN channel.medium_id IN (${ALBUM_MEDIUM_IDS}) THEN 'albums'
  WHEN channel.medium_id = ${ARTIST_MEDIUM_ID} THEN 'artists'
  ELSE NULL
END`;

function storedInsert(source: number, matchedSql: string, chipPartition: string): string {
  return `WITH seeds AS (
    SELECT listener_id, channel_id, ${EFFECTIVE_WEIGHT} AS weight
    FROM stats_taste_profile
    WHERE listener_id = ANY($1::uuid[])
  ),
  matched AS (
    ${matchedSql}
  ),
  with_chip AS (
    SELECT matched.listener_id,
           matched.channel_id,
           matched.score,
           ${CHIP_CASE} AS chip
    FROM matched
    JOIN channel ON channel.id = matched.channel_id
  ),
  ranked AS (
    SELECT listener_id,
           channel_id,
           score,
           row_number() OVER (
             PARTITION BY listener_id, ${chipPartition}
             ORDER BY score DESC, channel_id
           ) AS rank,
           max(score) OVER (PARTITION BY listener_id, ${chipPartition}) AS top_score
    FROM with_chip
    WHERE chip IS NOT NULL
  )
  INSERT INTO stats_recommendation (listener_id, channel_id, score, strength, computed_at, source)
  SELECT listener_id,
         channel_id,
         score,
         GREATEST(1, LEAST(5, round(score / NULLIF(top_score, 0) * 5)))::smallint,
         now(),
         ${source}
  FROM ranked
  WHERE rank <= ${RECOMMENDATION_SOURCE_LIMIT} AND top_score > 0
  ON CONFLICT (listener_id, channel_id) DO NOTHING`;
}

/** Podroll targets of the listener's Taste Profile shows. */
export const STORED_CREATOR_RECOMMENDATION_SQL = storedInsert(
  2,
  `SELECT seeds.listener_id, target.id AS channel_id, 1::float8 AS score
   FROM seeds
   JOIN channel_podroll podroll ON podroll.channel_id = seeds.channel_id
   JOIN channel_podroll_remote_item item ON item.channel_podroll_id = podroll.id
   JOIN channel target ON target.podcast_guid = item.feed_guid
   WHERE target.id <> seeds.channel_id
   ${excludedFromListener('target.id', 'seeds.listener_id')}
   GROUP BY seeds.listener_id, target.id`,
  'chip'
);

/** Shows that share a credited person with the listener's Taste Profile shows. */
export const STORED_SHARED_PEOPLE_RECOMMENDATION_SQL = storedInsert(
  3,
  `SELECT seeds.listener_id,
          target.id AS channel_id,
          count(DISTINCT credit.person_id)::float8 AS score
   FROM seeds
   JOIN (
     SELECT channel_id, person_id FROM channel_person WHERE person_id IS NOT NULL
     UNION
     SELECT channel_id, person_id FROM channel_item_person_count
   ) seed_credit ON seed_credit.channel_id = seeds.channel_id
   JOIN (
     SELECT channel_id, person_id FROM channel_person WHERE person_id IS NOT NULL
     UNION
     SELECT channel_id, person_id FROM channel_item_person_count
   ) credit ON credit.person_id = seed_credit.person_id
   JOIN channel target ON target.id = credit.channel_id
   WHERE target.id <> seeds.channel_id
   ${excludedFromListener('target.id', 'seeds.listener_id')}
   GROUP BY seeds.listener_id, target.id`,
  'chip'
);

/** Popular podcasts in the same categories as the listener's Taste Profile shows. */
export const STORED_CATEGORY_RECOMMENDATION_SQL = storedInsert(
  4,
  `SELECT seeds.listener_id,
          target.id AS channel_id,
          max(popularity.month_count)::float8 AS score
   FROM seeds
   JOIN channel_category seed_category ON seed_category.channel_id = seeds.channel_id
   JOIN channel_category match_category ON match_category.category_id = seed_category.category_id
   JOIN channel target ON target.id = match_category.channel_id
   JOIN stats_popularity_channel popularity ON popularity.channel_id = target.id
   WHERE target.medium_id IN (${PODCAST_MEDIUM_IDS})
     AND popularity.month_count > 0
     AND target.id <> seeds.channel_id
   ${excludedFromListener('target.id', 'seeds.listener_id')}
   GROUP BY seeds.listener_id, target.id`,
  'chip'
);

const LIVE_SHOW_SQL = `WITH seeds AS (
    SELECT DISTINCT unnest($1::int[]) AS channel_id
  ),
  excluded AS (
    SELECT DISTINCT unnest($2::int[]) AS channel_id
  ),
  creators AS (
    SELECT target.id AS channel_id, 2::smallint AS source, 1::float8 AS score
    FROM seeds
    JOIN channel_podroll podroll ON podroll.channel_id = seeds.channel_id
    JOIN channel_podroll_remote_item item ON item.channel_podroll_id = podroll.id
    JOIN channel target ON target.podcast_guid = item.feed_guid
    WHERE target.medium_id = ANY($3::int[])
      AND NOT EXISTS (SELECT 1 FROM seeds own WHERE own.channel_id = target.id)
      AND NOT EXISTS (SELECT 1 FROM excluded skip WHERE skip.channel_id = target.id)
    GROUP BY target.id
  ),
  shared_people AS (
    SELECT target.id AS channel_id,
           3::smallint AS source,
           count(DISTINCT credit.person_id)::float8 AS score
    FROM seeds
    JOIN (
      SELECT channel_id, person_id FROM channel_person WHERE person_id IS NOT NULL
      UNION
      SELECT channel_id, person_id FROM channel_item_person_count
    ) seed_credit ON seed_credit.channel_id = seeds.channel_id
    JOIN (
      SELECT channel_id, person_id FROM channel_person WHERE person_id IS NOT NULL
      UNION
      SELECT channel_id, person_id FROM channel_item_person_count
    ) credit ON credit.person_id = seed_credit.person_id
    JOIN channel target ON target.id = credit.channel_id
    WHERE target.medium_id = ANY($3::int[])
      AND NOT EXISTS (SELECT 1 FROM seeds own WHERE own.channel_id = target.id)
      AND NOT EXISTS (SELECT 1 FROM excluded skip WHERE skip.channel_id = target.id)
    GROUP BY target.id
  ),
  categories AS (
    SELECT target.id AS channel_id,
           4::smallint AS source,
           max(popularity.month_count)::float8 AS score
    FROM seeds
    JOIN channel_category seed_category ON seed_category.channel_id = seeds.channel_id
    JOIN channel_category match_category ON match_category.category_id = seed_category.category_id
    JOIN channel target ON target.id = match_category.channel_id
    JOIN stats_popularity_channel popularity ON popularity.channel_id = target.id
    WHERE $5::boolean
      AND target.medium_id IN (${PODCAST_MEDIUM_IDS})
      AND target.medium_id = ANY($3::int[])
      AND popularity.month_count > 0
      AND NOT EXISTS (SELECT 1 FROM seeds own WHERE own.channel_id = target.id)
      AND NOT EXISTS (SELECT 1 FROM excluded skip WHERE skip.channel_id = target.id)
    GROUP BY target.id
  ),
  combined AS (
    SELECT * FROM creators
    UNION ALL
    SELECT * FROM shared_people
    UNION ALL
    SELECT * FROM categories
  ),
  best AS (
    SELECT DISTINCT ON (channel_id) channel_id, source, score
    FROM combined
    ORDER BY channel_id, source ASC, score DESC
  ),
  ranked AS (
    SELECT channel_id,
           source,
           score,
           row_number() OVER (PARTITION BY source ORDER BY score DESC, channel_id) AS rank,
           max(score) OVER (PARTITION BY source) AS top_score
    FROM best
  )
  SELECT channel_id, source, score
  FROM ranked
  WHERE rank <= $4 AND top_score > 0
  ORDER BY source ASC, score DESC, channel_id ASC`;

type LiveShowRow = { channel_id: number; source: number; score: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function rowsOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((row) => (isRecord(row) ? [row] : []));
}

function toChannelDto(channel: Channel): DTOAccountTasteProfileChannel {
  const images = channel.channel_images ?? [];
  return {
    id_text: channel.id_text,
    slug: channel.slug,
    title: channel.title,
    medium_id: channel.medium_id,
    channel_images: images.map((image) => ({
      url: image.url,
      image_width_size: image.image_width_size,
      is_resized: image.is_resized,
    })),
  };
}

function emptyShowSections(chip: RecommendationShowChip): DTORecommendationShowSection[] {
  return recommendationShowSourcesForChip(chip).map((source) => ({
    source,
    items: [],
    empty_reason: source === 'listeners' ? 'listeners' : source,
  }));
}

function withListeners(
  chip: RecommendationShowChip,
  later: DTORecommendationShowSection[],
  notice: RecommendationNotice | null
): DTOAccountRecommendationList {
  const listeners: DTORecommendationShowSection = {
    source: 'listeners',
    items: [],
    empty_reason: 'listeners',
  };
  const sections = [listeners, ...later.filter((section) => section.source !== 'listeners')];
  const ordered = recommendationShowSourcesForChip(chip).map((source) => {
    return (
      sections.find((section) => section.source === source) ?? {
        source,
        items: [],
        empty_reason: source,
      }
    );
  });
  return {
    items: ordered.flatMap((section) => section.items),
    sections: ordered,
    notice,
  };
}

async function channelsById(
  manager: EntityManager,
  ids: number[]
): Promise<Map<number, DTOAccountTasteProfileChannel>> {
  const map = new Map<number, DTOAccountTasteProfileChannel>();
  if (ids.length === 0) {
    return map;
  }
  const channels = await manager.getRepository(Channel).find({
    where: { id: In(ids) },
    relations: { channel_images: true },
  });
  for (const channel of channels) {
    map.set(channel.id, toChannelDto(channel));
  }
  return map;
}

async function queryLiveShowRows(
  manager: EntityManager,
  input: {
    seedChannelIds: number[];
    excludeChannelIds: number[];
    chip: RecommendationShowChip;
  }
): Promise<LiveShowRow[]> {
  if (input.seedChannelIds.length === 0) {
    return [];
  }
  const queried: unknown = await manager.query(LIVE_SHOW_SQL, [
    input.seedChannelIds,
    input.excludeChannelIds,
    [...RECOMMENDATION_MEDIUM_IDS[input.chip]],
    RECOMMENDATION_SOURCE_LIMIT,
    input.chip === 'podcasts',
  ]);
  const liveRows: LiveShowRow[] = [];
  for (const row of rowsOf(queried)) {
    const channelId = asNumber(row.channel_id);
    const source = asNumber(row.source);
    const score = asNumber(row.score);
    if (channelId === null || source === null || score === null) {
      continue;
    }
    liveRows.push({ channel_id: channelId, source, score });
  }
  return liveRows;
}

export async function liveShowRecommendations(
  manager: EntityManager,
  input: {
    seedChannelIds: number[];
    excludeChannelIds: number[];
    chip: RecommendationShowChip;
    notice: RecommendationNotice | null;
  }
): Promise<DTOAccountRecommendationList> {
  const liveRows = await queryLiveShowRows(manager, input);
  if (liveRows.length === 0 && input.seedChannelIds.length === 0) {
    return {
      items: [],
      sections: emptyShowSections(input.chip),
      notice: input.notice,
    };
  }
  const channelMap = await channelsById(
    manager,
    liveRows.map((row) => row.channel_id)
  );
  const bySource = new Map<number, DTOAccountRecommendation[]>();
  const scores = new Map<number, number[]>();
  for (const row of liveRows) {
    const channel = channelMap.get(row.channel_id);
    if (channel === undefined) {
      continue;
    }
    const list = bySource.get(row.source) ?? [];
    list.push({ channel, strength: 1 });
    bySource.set(row.source, list);
    const scoreList = scores.get(row.source) ?? [];
    scoreList.push(row.score);
    scores.set(row.source, scoreList);
  }
  for (const [source, items] of bySource) {
    const top = Math.max(...(scores.get(source) ?? [0]));
    const sourceScores = scores.get(source) ?? [];
    items.forEach((item, index) => {
      item.strength = recommendationStrength(sourceScores[index] ?? 0, top);
    });
  }
  const sections: DTORecommendationShowSection[] = recommendationShowSourcesForChip(input.chip)
    .filter((source) => source !== 'listeners')
    .map((source) => {
      const code = source === 'creators' ? 2 : source === 'people' ? 3 : 4;
      const items = bySource.get(code) ?? [];
      return {
        source,
        items,
        empty_reason: items.length === 0 ? source : null,
      };
    });
  return withListeners(input.chip, sections, input.notice);
}

const PEOPLE_ON_CHANNELS_SQL = `WITH credit AS (
    SELECT person_id, 1::float8 AS weight
    FROM channel_person
    WHERE person_id IS NOT NULL AND channel_id = ANY($1::int[])
    UNION ALL
    SELECT person_id, LEAST(item_count, 5)::float8 / 5
    FROM channel_item_person_count
    WHERE channel_id = ANY($1::int[])
  ),
  scored AS (
    SELECT person_id, sum(weight) AS score
    FROM credit
    GROUP BY person_id
  ),
  ranked AS (
    SELECT person_id,
           score,
           row_number() OVER (ORDER BY score DESC, person_id) AS rank,
           max(score) OVER () AS top_score
    FROM scored
    WHERE score > 0
  )
  SELECT person.id_text,
         person.display_name,
         person.summary,
         person.list_image_url,
         person.item_appearance_count,
         person.channel_cast_count,
         person.latest_appearance_at,
         ${PERSON_TOP_CHANNEL_TITLES_SELECT},
         GREATEST(1, LEAST(5, round(ranked.score / NULLIF(ranked.top_score, 0) * 5)))::int AS strength
  FROM ranked
  JOIN person ON person.id = ranked.person_id
  WHERE ranked.rank <= $4
    AND ($2::int IS NULL OR NOT EXISTS (
      SELECT 1 FROM account_following_person follow
      WHERE follow.account_id = $2 AND follow.person_id = person.id
    ))
    AND NOT (person.id_text = ANY($3::text[]))`;

export function personRecommendationFromRecord(value: unknown): DTOPersonRecommendation | null {
  if (!isRecord(value)) {
    return null;
  }
  const record = value;
  const idText = record.id_text;
  const displayName = record.display_name;
  const strength = asNumber(record.strength);
  if (typeof idText !== 'string' || typeof displayName !== 'string' || strength === null) {
    return null;
  }
  if (!Number.isInteger(strength)) {
    return null;
  }
  const latest = record.latest_appearance_at;
  return {
    person: {
      channel_cast_count: asNumber(record.channel_cast_count) ?? 0,
      display_name: displayName,
      id_text: idText,
      item_appearance_count: asNumber(record.item_appearance_count) ?? 0,
      latest_appearance_at:
        latest instanceof Date ? latest.toISOString() : typeof latest === 'string' ? latest : null,
      list_image_url: typeof record.list_image_url === 'string' ? record.list_image_url : null,
      summary: typeof record.summary === 'string' ? record.summary : null,
      top_channel_titles: Array.isArray(record.top_channel_titles)
        ? record.top_channel_titles.flatMap((title) =>
            typeof title === 'string' && title.trim() !== '' ? [title] : []
          )
        : [],
    },
    strength,
  };
}

export async function peopleOnChannels(
  manager: EntityManager,
  input: {
    channelIds: number[];
    accountId: number | null;
    excludePersonIdTexts: string[];
  }
): Promise<DTOPersonRecommendation[]> {
  if (input.channelIds.length === 0) {
    return [];
  }
  const queried: unknown = await manager.query(PEOPLE_ON_CHANNELS_SQL, [
    input.channelIds,
    input.accountId,
    input.excludePersonIdTexts,
    RECOMMENDATION_SOURCE_LIMIT,
  ]);
  return rowsOf(queried).flatMap((row) => {
    const person = personRecommendationFromRecord(row);
    return person === null ? [] : [person];
  });
}

export function personSections(
  followed: DTOPersonRecommendation[],
  recommended: DTOPersonRecommendation[],
  notice: RecommendationNotice | null
): DTOPersonRecommendationList {
  const followedIds = new Set(followed.map((item) => item.person.id_text));
  const recommendedOnly = recommended.filter((item) => !followedIds.has(item.person.id_text));
  const sections: DTORecommendationPersonSection[] = RECOMMENDATION_PERSON_SOURCES.map((source) => {
    const items = source === 'followed_shows' ? followed : recommendedOnly;
    return {
      source,
      items,
      empty_reason: items.length === 0 ? source : null,
    };
  });
  return {
    items: sections.flatMap((section) => section.items),
    sections,
    notice,
  };
}

const SHOW_CHIPS: RecommendationShowChip[] = ['podcasts', 'albums', 'artists'];

/** Channel ids from creator, people, and category sources across every show chip. */
export async function liveRecommendedChannelIds(
  manager: EntityManager,
  seedChannelIds: number[],
  excludeChannelIds: number[]
): Promise<number[]> {
  const ids: number[] = [];
  for (const chip of SHOW_CHIPS) {
    const rows = await queryLiveShowRows(manager, {
      seedChannelIds,
      excludeChannelIds,
      chip,
    });
    for (const row of rows) {
      ids.push(row.channel_id);
    }
  }
  return ids;
}

export async function channelIdsForIdTexts(
  manager: EntityManager,
  idTexts: string[]
): Promise<number[]> {
  if (idTexts.length === 0) {
    return [];
  }
  const queried: unknown = await manager.query(
    `SELECT id FROM channel WHERE id_text = ANY($1::text[])`,
    [idTexts]
  );
  return rowsOf(queried).flatMap((row) => {
    const id = asNumber(row.id);
    return id === null ? [] : [id];
  });
}

const PREVIEW_POPULAR_SEED_LIMIT = 8;

/**
 * Seeds a signed-out preview that followed nothing, from public channels with the highest
 * month popularity for that chip. People use every show medium. These ids are seeds, not rows.
 */
async function popularPreviewSeedChannelIds(
  manager: EntityManager,
  chip: RecommendationShowChip | 'people',
  excludeChannelIds: number[]
): Promise<number[]> {
  const mediumIds =
    chip === 'people'
      ? [
          ...RECOMMENDATION_MEDIUM_IDS.podcasts,
          ...RECOMMENDATION_MEDIUM_IDS.albums,
          ...RECOMMENDATION_MEDIUM_IDS.artists,
        ]
      : [...RECOMMENDATION_MEDIUM_IDS[chip]];
  const queried: unknown = await manager.query(
    `SELECT channel.id AS channel_id
     FROM channel
     JOIN stats_popularity_channel popularity ON popularity.channel_id = channel.id
     WHERE channel.medium_id = ANY($1::int[])
       AND channel.archived_slimmed_at IS NULL
       AND popularity.month_count > 0
       AND NOT (channel.id = ANY($2::int[]))
     ORDER BY popularity.month_count DESC, channel.id ASC
     LIMIT $3`,
    [mediumIds, excludeChannelIds, PREVIEW_POPULAR_SEED_LIMIT]
  );
  return rowsOf(queried).flatMap((row) => {
    const id = asNumber(row.channel_id);
    return id === null ? [] : [id];
  });
}

export async function previewRecommendations(input: {
  chip: RecommendationShowChip | 'people';
  channelIdTexts: string[];
  hiddenChannelIdTexts: string[];
}): Promise<DTOAccountRecommendationList | DTOPersonRecommendationList> {
  const manager = AppDataSourceReadWrite.manager;
  const hiddenChannelIds = await channelIdsForIdTexts(manager, input.hiddenChannelIdTexts);
  const seedChannelIds =
    input.channelIdTexts.length === 0
      ? await popularPreviewSeedChannelIds(manager, input.chip, hiddenChannelIds)
      : await channelIdsForIdTexts(manager, input.channelIdTexts);
  if (input.chip === 'people') {
    const followed = await peopleOnChannels(manager, {
      channelIds: seedChannelIds,
      accountId: null,
      excludePersonIdTexts: [],
    });
    const recommendedIds = await liveRecommendedChannelIds(
      manager,
      seedChannelIds,
      hiddenChannelIds
    );
    const recommended = await peopleOnChannels(manager, {
      channelIds: recommendedIds,
      accountId: null,
      excludePersonIdTexts: followed.map((item) => item.person.id_text),
    });
    return personSections(followed, recommended, 'create_account');
  }
  return liveShowRecommendations(manager, {
    seedChannelIds,
    excludeChannelIds: hiddenChannelIds,
    chip: input.chip,
    notice: 'create_account',
  });
}

export function groupStoredShowRows(
  chip: RecommendationShowChip,
  rows: Array<{ source: number; item: DTOAccountRecommendation }>,
  notice: RecommendationNotice | null
): DTOAccountRecommendationList {
  const sections = recommendationShowSourcesForChip(chip).map((source) => {
    const code =
      source === 'listeners' ? 1 : source === 'creators' ? 2 : source === 'people' ? 3 : 4;
    const known = recommendationShowSourceFromCode(code);
    const items = rows.flatMap((row) => (row.source === code && known !== null ? [row.item] : []));
    return {
      source,
      items,
      empty_reason: items.length === 0 ? source : null,
    };
  });
  return {
    items: sections.flatMap((section) => section.items),
    sections,
    notice,
  };
}
