export const ACTION_TYPES = [
  'browse',
  'unfollow-shows',
  'follow-shows',
  'follow-person',
  'ensure-playlist',
  'listen',
  'clip',
  'taste',
  'directory-add',
  'directory-follow-up',
];

const DAY_MS = 24 * 60 * 60 * 1000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KINDS = new Set(['podcast', 'album', 'artist']);

export function utcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

export function isoWeekKey(date) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((utc.getTime() - yearStart.getTime()) / DAY_MS / 7 + 1 / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function countedListenSeconds(durationSeconds, cap) {
  if (
    typeof durationSeconds !== 'number' ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    return cap;
  }
  const half = Math.max(1, Math.floor(durationSeconds / 2));
  return Math.min(cap, half);
}

export function parseMediaDurationSeconds(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return parsed > 0 ? Math.floor(parsed) : null;
  }
  const parts = trimmed.split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((part) => /^\d+$/.test(part))) {
    return null;
  }
  const numbers = parts.map((part) => Number(part));
  const seconds =
    numbers.length === 2
      ? numbers[0] * 60 + numbers[1]
      : numbers[0] * 3600 + numbers[1] * 60 + numbers[2];
  return seconds > 0 ? seconds : null;
}

function fail(message) {
  throw new Error(message);
}

function parseShow(value, label) {
  if (typeof value !== 'object' || value === null) {
    fail(`${label} must be a show`);
  }
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const url = typeof value.url === 'string' ? value.url.trim() : '';
  const podcastIndexId = value.podcastIndexId;
  const kind = value.kind;
  if (title === '') {
    fail(`${label} needs a title`);
  }
  if (!url.startsWith('https://')) {
    fail(`${label} needs an https feed url`);
  }
  if (!Number.isInteger(podcastIndexId) || podcastIndexId < 1) {
    fail(`${label} needs a Podcast Index id`);
  }
  if (!KINDS.has(kind)) {
    fail(`${label} kind must be podcast, album, or artist`);
  }
  return { title, podcastIndexId, url, kind };
}

function showList(value, label) {
  if (!Array.isArray(value)) {
    fail(`${label} must be a list of shows`);
  }
  return value.map((item, index) => parseShow(item, `${label} ${index + 1}`));
}

function readyDirectoryAdd(add) {
  if (add === null) {
    return null;
  }
  if (typeof add !== 'object') {
    fail('directoryAdd must be an object or null');
  }
  const url = typeof add.url === 'string' ? add.url.trim() : '';
  const podcastIndexId = add.podcastIndexId;
  const relatedShowTitle = typeof add.relatedShowTitle === 'string' ? add.relatedShowTitle : '';
  const ready =
    url !== '' &&
    typeof podcastIndexId === 'number' &&
    Number.isInteger(podcastIndexId) &&
    podcastIndexId >= 1;
  return { url, podcastIndexId: ready ? podcastIndexId : null, relatedShowTitle, ready };
}

function parseEpoch(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    fail('epochDate must be YYYY-MM-DD');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || utcDateKey(date) !== value) {
    fail('epochDate must be YYYY-MM-DD');
  }
  return date;
}

function parseMembership(value, slug, index) {
  if (typeof value !== 'object' || value === null) {
    fail(`${slug} membership ${index + 1} must be an object`);
  }
  const id = typeof value.id === 'string' ? value.id : '';
  if (id === '') {
    fail(`${slug} membership ${index + 1} needs a group id`);
  }
  if (!Number.isInteger(value.arcStart) || value.arcStart < 0) {
    fail(`${slug} ${id} arcStart must be a non-negative integer`);
  }
  if (!Number.isInteger(value.miss) || value.miss < 1) {
    fail(`${slug} ${id} miss must be a positive integer`);
  }
  return { id, arcStart: value.arcStart, miss: value.miss };
}

function parseGroups(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    fail('Profiles need a groups object');
  }
  const groups = {};
  const seenIds = new Set();
  for (const [id, group] of Object.entries(raw)) {
    if (typeof group !== 'object' || group === null) {
      fail(`Group ${id} must be an object`);
    }
    const shows = showList(group.shows, `${id} shows`);
    if (shows.length < 5) {
      fail(`Group ${id} needs at least five shows`);
    }
    for (const show of shows) {
      if (seenIds.has(show.podcastIndexId)) {
        fail(`Duplicate Podcast Index id ${show.podcastIndexId}`);
      }
      seenIds.add(show.podcastIndexId);
    }
    groups[id] = shows;
  }
  if (Object.keys(groups).length === 0) {
    fail('Profiles need at least one group');
  }
  return groups;
}

export function parseProfiles(raw) {
  if (typeof raw !== 'object' || raw === null) {
    fail('Profiles must be an object');
  }
  const epochDate = parseEpoch(raw.epochDate);
  const groups = parseGroups(raw.groups);
  if (!Array.isArray(raw.accounts)) {
    fail('Profiles need an accounts array');
  }
  const seen = new Set();
  const membersByGroup = new Map(Object.keys(groups).map((id) => [id, []]));
  const accounts = raw.accounts.map((row) => {
    if (typeof row !== 'object' || row === null) {
      fail('Each account must be an object');
    }
    const slug = typeof row.slug === 'string' ? row.slug : '';
    if (!SLUG.test(slug) || slug.length < 3 || slug.length > 32) {
      fail(`Invalid slug ${slug}`);
    }
    if (seen.has(slug)) {
      fail(`Duplicate slug ${slug}`);
    }
    seen.add(slug);
    const displayName = typeof row.displayName === 'string' ? row.displayName.trim() : '';
    if (displayName === '' || displayName.length > 255) {
      fail(`Invalid display name for ${slug}`);
    }
    if (!Array.isArray(row.weekdays) || row.weekdays.length === 0) {
      fail(`${slug} needs weekdays`);
    }
    const weekdays = [...new Set(row.weekdays)];
    if (!weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)) {
      fail(`${slug} weekdays must be 0 through 6`);
    }
    if (row.medium !== 'av' && row.medium !== 'music') {
      fail(`${slug} medium must be av or music`);
    }
    if (!Number.isInteger(row.listenCount) || row.listenCount < 1 || row.listenCount > 3) {
      fail(`${slug} listenCount must be 1, 2, or 3`);
    }
    if (!Number.isInteger(row.secondsCap) || row.secondsCap < 1) {
      fail(`${slug} secondsCap must be a positive integer`);
    }
    const personName =
      row.personName === null
        ? null
        : typeof row.personName === 'string' && row.personName.trim() !== ''
          ? row.personName.trim()
          : fail(`${slug} personName must be a name or null`);
    if (!Array.isArray(row.memberships) || row.memberships.length === 0) {
      fail(`${slug} needs memberships`);
    }
    const memberships = row.memberships.map((membership, index) =>
      parseMembership(membership, slug, index)
    );
    const memberIds = new Set();
    for (const membership of memberships) {
      if (!Object.hasOwn(groups, membership.id)) {
        fail(`${slug} membership ${membership.id} is not a group`);
      }
      if (memberIds.has(membership.id)) {
        fail(`${slug} repeats group ${membership.id}`);
      }
      memberIds.add(membership.id);
      const shows = groups[membership.id];
      if (membership.arcStart >= shows.length || membership.miss >= shows.length) {
        fail(`${slug} ${membership.id} arc does not fit the group`);
      }
      membersByGroup.get(membership.id).push(membership);
    }
    return {
      slug,
      displayName,
      active: row.active !== false,
      weekdays,
      medium: row.medium,
      listenCount: row.listenCount,
      secondsCap: row.secondsCap,
      clip: row.clip === true,
      queueExtra: row.queueExtra === true,
      memberships,
      personName,
      directoryAdd: readyDirectoryAdd(row.directoryAdd),
    };
  });
  if (accounts.length === 0) {
    fail('Profiles have no accounts');
  }
  for (const [id, memberships] of membersByGroup) {
    const covered = new Array(groups[id].length).fill(0);
    for (const membership of memberships) {
      for (let offset = 0; offset < membership.miss; offset += 1) {
        covered[(membership.arcStart + offset) % groups[id].length] += 1;
      }
    }
    if (covered.some((count) => count !== 1)) {
      fail(`Group ${id} miss arcs must partition the circle`);
    }
  }
  return { epochDate, groups, accounts };
}

export function emptyState() {
  return {
    completedDates: {},
    bootstrapped: [],
    followedShowIds: {},
    personFollowed: [],
    playlistIds: {},
    directoryAdds: [],
    catalogAdds: [],
    listenCounts: {},
    sessions: {},
  };
}

export function catalogShowAction(podcastIndexId, stored, catalogAdds) {
  if (stored === true) {
    return 'ready';
  }
  const queued =
    Array.isArray(catalogAdds) &&
    catalogAdds.some(
      (row) => typeof row === 'object' && row !== null && row.podcastIndexId === podcastIndexId
    );
  return queued ? 'waiting' : 'add';
}

function normalizeState(raw) {
  const state = typeof raw === 'object' && raw !== null ? raw : {};
  return {
    completedDates:
      typeof state.completedDates === 'object' && state.completedDates !== null
        ? state.completedDates
        : {},
    bootstrapped: Array.isArray(state.bootstrapped) ? state.bootstrapped : [],
    followedShowIds:
      typeof state.followedShowIds === 'object' && state.followedShowIds !== null
        ? state.followedShowIds
        : {},
    personFollowed: Array.isArray(state.personFollowed) ? state.personFollowed : [],
    playlistIds:
      typeof state.playlistIds === 'object' && state.playlistIds !== null ? state.playlistIds : {},
    directoryAdds: Array.isArray(state.directoryAdds) ? state.directoryAdds : [],
    catalogAdds: Array.isArray(state.catalogAdds) ? state.catalogAdds : [],
    listenCounts:
      typeof state.listenCounts === 'object' && state.listenCounts !== null
        ? state.listenCounts
        : {},
    sessions: typeof state.sessions === 'object' && state.sessions !== null ? state.sessions : {},
  };
}

function isoWeekThursday(date) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  return utc;
}

export function isoWeekSerial(date) {
  return Math.floor(isoWeekThursday(date).getTime() / (7 * DAY_MS));
}

export function weekShift(date, epochDate, length) {
  const delta = isoWeekSerial(date) - isoWeekSerial(epochDate);
  return ((delta % length) + length) % length;
}

function missedIndexes(count, arcStart, miss, shift) {
  const start = (arcStart + shift) % count;
  const missed = new Set();
  for (let offset = 0; offset < miss; offset += 1) {
    missed.add((start + offset) % count);
  }
  return missed;
}

function membershipSlice(shows, membership, shift) {
  const missed = missedIndexes(shows.length, membership.arcStart, membership.miss, shift);
  const followed = [];
  const missing = [];
  shows.forEach((show, index) => {
    if (missed.has(index)) {
      missing.push(show);
    } else {
      followed.push(show);
    }
  });
  return { id: membership.id, followed, missing };
}

function takeCycled(shows, count, shift) {
  if (shows.length === 0 || count < 1) {
    return [];
  }
  const start = shift % shows.length;
  const picked = [];
  for (let index = 0; index < count; index += 1) {
    picked.push(shows[(start + index) % shows.length]);
  }
  return picked;
}

function listenShows(followed, profile, albumShift) {
  const albums = followed.filter((show) => show.kind === 'album');
  const podcasts = followed.filter((show) => show.kind === 'podcast');
  if (profile.medium === 'music') {
    const source = albums.length > 0 ? albums : followed.filter((show) => show.kind !== 'artist');
    return takeCycled(source, profile.listenCount, albumShift);
  }
  const picked = takeCycled(podcasts, profile.listenCount, 0);
  if (albums.length > 0) {
    picked.push(albums[albumShift % albums.length]);
  }
  return picked;
}

export function assignmentsAt(raw, date) {
  const parsed = parseProfiles(raw);
  const bySlug = {};
  for (const account of parsed.accounts) {
    let albumShift = 0;
    const memberships = account.memberships.map((membership) => {
      const shows = parsed.groups[membership.id];
      const shift = weekShift(date, parsed.epochDate, shows.length);
      if (membership.id === 'music') {
        albumShift = shift;
      }
      return { ...membershipSlice(shows, membership, shift), shift };
    });
    const followed = memberships.flatMap((membership) => membership.followed);
    bySlug[account.slug] = {
      shows: followed,
      listen: listenShows(followed, account, albumShift),
      memberships,
    };
  }
  return parsed.accounts.map((account) => ({
    slug: account.slug,
    medium: account.medium,
    ...bySlug[account.slug],
  }));
}

function followedIdsFor(state, slug) {
  const raw = state.followedShowIds[slug];
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((id) => Number.isInteger(id) && id >= 1);
}

function includesSlug(list, slug) {
  return list.includes(slug);
}

function poolById(groups) {
  const pool = new Map();
  for (const shows of Object.values(groups)) {
    for (const show of shows) {
      pool.set(show.podcastIndexId, show);
    }
  }
  return pool;
}

function planAccount(profile, parsed, context) {
  const base = {
    slug: profile.slug,
    displayName: profile.displayName,
    email: `alpha-sim-${profile.slug}@example.com`,
    medium: profile.medium,
    searchMedium: profile.medium === 'music' ? 'music' : 'all',
    notes: [],
    actions: [],
  };
  if (!profile.active) {
    return { account: { ...base, status: 'rest', reason: 'inactive' }, consumedWeek: false };
  }
  if (!profile.weekdays.includes(context.weekday)) {
    return { account: { ...base, status: 'rest', reason: 'weekday' }, consumedWeek: false };
  }
  if (context.state.completedDates[profile.slug] === context.dateKey) {
    return { account: { ...base, status: 'done', reason: 'already-ran' }, consumedWeek: false };
  }

  let albumShift = 0;
  const slices = profile.memberships.map((membership) => {
    const groupShows = parsed.groups[membership.id];
    const shift = weekShift(context.date, parsed.epochDate, groupShows.length);
    if (membership.id === 'music') {
      albumShift = shift;
    }
    return membershipSlice(groupShows, membership, shift);
  });
  const shows = slices.flatMap((slice) => slice.followed);
  if (shows.length === 0) {
    fail(`${profile.slug} needs at least one show`);
  }
  const targetIds = new Set(shows.map((show) => show.podcastIndexId));
  const pool = poolById(parsed.groups);
  const followedIds = followedIdsFor(context.state, profile.slug);
  const rotateOut = followedIds
    .filter((id) => pool.has(id) && !targetIds.has(id))
    .map((id) => pool.get(id));
  const actions = [
    {
      type: 'browse',
      paths: [
        `/channel/global/top?page=1&medium=${base.searchMedium}&range=week`,
        `/item/global/recent?page=1&medium=${base.searchMedium}`,
        base.medium === 'music'
          ? '/account/recommendations?chip=albums'
          : '/account/recommendations',
      ],
    },
  ];
  if (rotateOut.length > 0) {
    actions.push({ type: 'unfollow-shows', shows: rotateOut });
  }
  const unfollowed = shows.filter((show) => !followedIds.includes(show.podcastIndexId));
  if (unfollowed.length > 0) {
    actions.push({ type: 'follow-shows', shows: unfollowed });
  }
  if (profile.personName !== null && !includesSlug(context.state.personFollowed, profile.slug)) {
    actions.push({ type: 'follow-person', name: profile.personName });
  }
  const playlistId = context.state.playlistIds[profile.slug];
  if (typeof playlistId !== 'string' || playlistId === '') {
    actions.push({
      type: 'ensure-playlist',
      title: `${profile.displayName} Shelf`,
      description: `Private shelf for ${profile.displayName}.`,
      medium: profile.medium,
      sharableStatusId: 3,
    });
  }
  const pendingAdd = context.state.directoryAdds.find(
    (row) => row.slug === profile.slug && row.followedUp !== true
  );
  if (pendingAdd !== undefined && typeof pendingAdd.podcastIndexId === 'number') {
    actions.push({
      type: 'directory-follow-up',
      podcastIndexId: pendingAdd.podcastIndexId,
      secondsCap: profile.secondsCap,
    });
  }
  const todaysListens = listenShows(shows, profile, albumShift);
  actions.push({
    type: 'listen',
    shows: todaysListens,
    count: todaysListens.length,
    secondsCap: profile.secondsCap,
    queue: true,
    playlist: true,
    queueExtra: profile.queueExtra,
  });
  if (profile.clip && (context.weekday === 1 || context.weekday === 4)) {
    actions.push({ type: 'clip', title: `${profile.displayName} clip`, sharableStatusId: 3 });
  }
  actions.push({ type: 'taste' });

  let consumedWeek = false;
  const directoryAdd = profile.directoryAdd;
  if (directoryAdd !== null && !directoryAdd.ready) {
    base.notes.push('directory add is waiting for a feed url and Podcast Index id');
  }
  const alreadyAdded = context.state.directoryAdds.some((row) => row.slug === profile.slug);
  if (directoryAdd !== null && directoryAdd.ready && !alreadyAdded && !context.weekUsed) {
    actions.push({
      type: 'directory-add',
      url: directoryAdd.url,
      podcastIndexId: directoryAdd.podcastIndexId,
      relatedShowTitle: directoryAdd.relatedShowTitle,
    });
    consumedWeek = true;
  }

  return {
    account: { ...base, status: 'active', reason: null, actions },
    consumedWeek,
  };
}

export function planDay(profiles, date, state) {
  const parsed = parseProfiles(profiles);
  const normalized = normalizeState(state);
  const dateKey = utcDateKey(date);
  const weekKey = isoWeekKey(date);
  let weekUsed = normalized.directoryAdds.some((row) => row.week === weekKey);
  const accounts = [];
  for (const profile of parsed.accounts) {
    const planned = planAccount(profile, parsed, {
      date,
      dateKey,
      weekday: date.getUTCDay(),
      state: normalized,
      weekUsed,
    });
    if (planned.consumedWeek) {
      weekUsed = true;
    }
    accounts.push(planned.account);
  }
  return { date: dateKey, week: weekKey, accounts };
}
