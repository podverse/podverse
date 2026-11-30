export const ACTION_TYPES = [
  'browse',
  'follow-shows',
  'follow-person',
  'ensure-playlist',
  'listen',
  'clip',
  'taste',
  'directory-add',
  'directory-follow-up',
];

const SHOW_CAP = 6;
const DAY_MS = 24 * 60 * 60 * 1000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

function stringList(value, label) {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item !== '')) {
    fail(`${label} must be a list of titles`);
  }
  return value;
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

export function parseProfiles(raw) {
  if (typeof raw !== 'object' || raw === null) {
    fail('Profiles must be an object');
  }
  const sharedShowTitles = stringList(raw.sharedShowTitles, 'sharedShowTitles');
  if (!Array.isArray(raw.accounts)) {
    fail('Profiles need an accounts array');
  }
  const seen = new Set();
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
      useSharedShows: row.useSharedShows === true,
      showTitles: stringList(row.showTitles, `${slug} showTitles`),
      personName,
      directoryAdd: readyDirectoryAdd(row.directoryAdd),
    };
  });
  if (accounts.length === 0) {
    fail('Profiles have no accounts');
  }
  return { sharedShowTitles, accounts };
}

export function emptyState() {
  return {
    completedDates: {},
    bootstrapped: [],
    personFollowed: [],
    playlistIds: {},
    directoryAdds: [],
    listenCounts: {},
    sessions: {},
  };
}

function normalizeState(raw) {
  const state = typeof raw === 'object' && raw !== null ? raw : {};
  return {
    completedDates:
      typeof state.completedDates === 'object' && state.completedDates !== null
        ? state.completedDates
        : {},
    bootstrapped: Array.isArray(state.bootstrapped) ? state.bootstrapped : [],
    personFollowed: Array.isArray(state.personFollowed) ? state.personFollowed : [],
    playlistIds:
      typeof state.playlistIds === 'object' && state.playlistIds !== null ? state.playlistIds : {},
    directoryAdds: Array.isArray(state.directoryAdds) ? state.directoryAdds : [],
    listenCounts:
      typeof state.listenCounts === 'object' && state.listenCounts !== null
        ? state.listenCounts
        : {},
    sessions: typeof state.sessions === 'object' && state.sessions !== null ? state.sessions : {},
  };
}

function showTitlesFor(profile, sharedShowTitles) {
  const combined = profile.useSharedShows
    ? [...sharedShowTitles, ...profile.showTitles]
    : [...profile.showTitles];
  const titles = [];
  const seen = new Set();
  for (const title of combined) {
    const key = title.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    titles.push(title);
    if (titles.length === SHOW_CAP) {
      break;
    }
  }
  return titles;
}

function includesSlug(list, slug) {
  return list.includes(slug);
}

function planAccount(profile, sharedShowTitles, context) {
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

  const titles = showTitlesFor(profile, sharedShowTitles);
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
  if (!includesSlug(context.state.bootstrapped, profile.slug)) {
    actions.push({ type: 'follow-shows', titles });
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
  actions.push({
    type: 'listen',
    showTitles: titles,
    count: profile.listenCount,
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
    const planned = planAccount(profile, parsed.sharedShowTitles, {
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
