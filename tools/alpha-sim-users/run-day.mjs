import { randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACTION_TYPES,
  catalogShowAction,
  countedListenSeconds,
  emptyState,
  parseMediaDurationSeconds,
  planDay,
} from './planner.mjs';

const USER_AGENT = 'PodverseAlphaSim/1.0 (bot)';
const DEVICE_LABEL = 'Podverse Alpha Sim';
const CALL_GAP_MS = 1500;
const LISTEN_GAP_MS = 21000;
const QUEUE_MEDIUM_ID = { av: 20, music: 3 };
const PRIVATE_SHARABLE_STATUS = 3;

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

function argValue(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match === undefined ? null : match.slice(prefix.length);
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function textOf(value, key) {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const found = Reflect.get(value, key);
  return typeof found === 'string' && found !== '' ? found : null;
}

function rowsOf(body) {
  if (Array.isArray(body)) {
    return body;
  }
  if (typeof body === 'object' && body !== null && Array.isArray(body.data)) {
    return body.data;
  }
  return [];
}

function itemDurationSeconds(item) {
  if (typeof item !== 'object' || item === null) {
    return null;
  }
  const about = Reflect.get(item, 'item_about');
  const fromAbout =
    typeof about === 'object' && about !== null ? Reflect.get(about, 'duration') : undefined;
  return parseMediaDurationSeconds(fromAbout ?? Reflect.get(item, 'duration'));
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function apiOrigin() {
  const base = (process.env.ALPHA_SIM_API_BASE ?? 'https://api-alpha.podcastdj.com').replace(
    /\/$/,
    ''
  );
  const prefix = process.env.ALPHA_SIM_API_PREFIX ?? '/api/v2';
  return `${base}${prefix.startsWith('/') ? prefix : `/${prefix}`}`;
}

async function request(session, method, apiPath, body) {
  await sleep(CALL_GAP_MS);
  const headers = { accept: 'application/json', 'user-agent': USER_AGENT };
  if (session?.accessToken) {
    headers.authorization = `Bearer ${session.accessToken}`;
  }
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  const response = await fetch(`${apiOrigin()}${apiPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let parsed = null;
  if (text !== '') {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }
  if (!response.ok) {
    throw new ApiError(`${method} ${apiPath} failed`, response.status);
  }
  return parsed;
}

async function login(email, password, refreshToken) {
  if (typeof refreshToken === 'string' && refreshToken !== '') {
    try {
      const refreshed = await request(null, 'POST', '/auth/mobile/refresh', {
        refresh_token: refreshToken,
      });
      const accessToken = textOf(refreshed, 'access_token');
      const nextRefresh = textOf(refreshed, 'refresh_token');
      if (accessToken !== null && nextRefresh !== null) {
        return { accessToken, refreshToken: nextRefresh };
      }
    } catch {
      // A stale refresh token falls through to the password.
    }
  }
  const created = await request(null, 'POST', '/auth/mobile/token', {
    email,
    password,
    device_label: DEVICE_LABEL,
  });
  const accessToken = textOf(created, 'access_token');
  const nextRefresh = textOf(created, 'refresh_token');
  if (accessToken === null || nextRefresh === null) {
    throw new Error('login did not return a mobile token; second factor must stay off');
  }
  return { accessToken, refreshToken: nextRefresh };
}

const channelCache = new Map();

async function storedChannel(session, podcastIndexId) {
  if (channelCache.has(podcastIndexId)) {
    return channelCache.get(podcastIndexId);
  }
  const body = await request(session, 'GET', `/channel/podcast-index/${podcastIndexId}`);
  const channel = textOf(body, 'id_text') === null ? null : body;
  channelCache.set(podcastIndexId, channel);
  return channel;
}

function rememberCatalogAdd(state, show, dateKey) {
  state.catalogAdds.push({
    podcastIndexId: show.podcastIndexId,
    url: show.url,
    at: dateKey,
  });
}

async function resolveShow(session, state, show, context) {
  const channel = await storedChannel(session, show.podcastIndexId);
  if (channel !== null) {
    return { status: 'ready', channel };
  }
  if (catalogShowAction(show.podcastIndexId, false, state.catalogAdds) === 'waiting') {
    return { status: 'waiting', channel: null };
  }
  try {
    await request(session, 'POST', '/mq/rss/add/on-demand', {
      url: show.url,
      podcast_index_id: show.podcastIndexId,
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 429) {
      throw error;
    }
  }
  rememberCatalogAdd(state, show, context.dateKey);
  context.save();
  return { status: 'waiting', channel: null };
}

function rememberFollow(state, slug, podcastIndexId) {
  const current = Array.isArray(state.followedShowIds[slug]) ? state.followedShowIds[slug] : [];
  if (!current.includes(podcastIndexId)) {
    state.followedShowIds[slug] = [...current, podcastIndexId];
  }
}

function forgetFollow(state, slug, podcastIndexId) {
  const current = Array.isArray(state.followedShowIds[slug]) ? state.followedShowIds[slug] : [];
  state.followedShowIds[slug] = current.filter((id) => id !== podcastIndexId);
}

function showQueueMedium(show) {
  return show.kind === 'album' || show.kind === 'artist' ? 'music' : 'av';
}

async function followChannel(session, channelIdText) {
  await request(session, 'POST', '/account/follow/channel', { channel_id_text: channelIdText });
}

async function recentItems(session, channelIdText) {
  const body = await request(
    session,
    'GET',
    `/item/channel/recent/${encodeURIComponent(channelIdText)}?page=1`
  );
  return rowsOf(body).filter((item) => textOf(item, 'id_text') !== null);
}

async function postListen(session, item, secondsCap, memory) {
  if (memory.postedListen === true) {
    await sleep(LISTEN_GAP_MS);
  }
  const duration = itemDurationSeconds(item);
  const seconds = countedListenSeconds(duration, secondsCap);
  const body = {
    client_listen_id: randomUUID(),
    seconds_heard: seconds,
    item_id_text: textOf(item, 'id_text'),
  };
  if (duration !== null) {
    body.media_duration_seconds = duration;
  }
  await request(session, 'POST', '/stats/listen', body);
  memory.postedListen = true;
  return { seconds, itemIdText: body.item_id_text };
}

async function queueIdFor(session, medium) {
  const body = await request(session, 'GET', '/queue/all-for-account/private');
  const wanted = QUEUE_MEDIUM_ID[medium];
  const queue = rowsOf(body).find((row) => Reflect.get(row, 'medium_id') === wanted);
  return queue === undefined ? null : textOf(queue, 'id_text');
}

async function addToQueue(session, queueIdText, itemIdText) {
  await request(
    session,
    'POST',
    `/queue/${encodeURIComponent(queueIdText)}/item/${encodeURIComponent(itemIdText)}/last`,
    {}
  );
}

async function addToPlaylist(session, playlistIdText, itemIdText) {
  await request(
    session,
    'POST',
    `/playlist/${encodeURIComponent(playlistIdText)}/item/${encodeURIComponent(itemIdText)}/last`
  );
}

function resultError(error) {
  const status = error instanceof ApiError ? ` (${error.status})` : '';
  return `${error instanceof Error ? error.message : 'request failed'}${status}`.slice(0, 180);
}

async function runAction(action, session, state, account, context, memory) {
  if (action.type === 'browse') {
    for (const apiPath of action.paths) {
      await request(session, 'GET', apiPath);
    }
    return { type: 'browse', result: 'ok' };
  }
  if (action.type === 'follow-shows') {
    const missed = [];
    const waiting = [];
    let followed = 0;
    for (const show of action.shows) {
      const resolved = await resolveShow(session, state, show, context);
      if (resolved.status === 'waiting') {
        waiting.push(show.title);
        continue;
      }
      const channelIdText = textOf(resolved.channel, 'id_text');
      if (channelIdText === null) {
        missed.push(show.title);
        continue;
      }
      await followChannel(session, channelIdText);
      rememberFollow(state, account.slug, show.podcastIndexId);
      followed += 1;
    }
    context.save();
    const result = missed.length > 0 ? 'miss' : waiting.length > 0 ? 'waiting' : 'ok';
    return { type: 'follow-shows', result, followed, missed, waiting };
  }
  if (action.type === 'unfollow-shows') {
    const missed = [];
    let unfollowed = 0;
    for (const show of action.shows) {
      const channel = await storedChannel(session, show.podcastIndexId);
      const channelIdText = textOf(channel, 'id_text');
      if (channelIdText === null) {
        forgetFollow(state, account.slug, show.podcastIndexId);
        missed.push(show.title);
        continue;
      }
      await request(session, 'POST', '/account/unfollow/channel', {
        channel_id_text: channelIdText,
      });
      forgetFollow(state, account.slug, show.podcastIndexId);
      unfollowed += 1;
    }
    context.save();
    return {
      type: 'unfollow-shows',
      result: missed.length > 0 ? 'miss' : 'ok',
      unfollowed,
      missed,
    };
  }
  if (action.type === 'follow-person') {
    const body = await request(
      session,
      'GET',
      `/person?q=${encodeURIComponent(action.name)}&page=1&limit=10`
    );
    const person = rowsOf(body).find(
      (row) => textOf(row, 'display_name')?.toLowerCase() === action.name.toLowerCase()
    );
    const personIdText = textOf(person, 'id_text');
    if (personIdText === null) {
      return { type: 'follow-person', result: 'miss', name: action.name };
    }
    await request(session, 'POST', '/account/follow/person', { person_id_text: personIdText });
    if (!state.personFollowed.includes(account.slug)) {
      state.personFollowed.push(account.slug);
    }
    return { type: 'follow-person', result: 'ok', name: action.name };
  }
  if (action.type === 'ensure-playlist') {
    const created = await request(session, 'POST', '/playlist', {
      title: action.title,
      description: action.description,
      medium: action.medium,
      sharable_status_id: action.sharableStatusId ?? PRIVATE_SHARABLE_STATUS,
    });
    const playlistIdText = textOf(created, 'id_text');
    if (playlistIdText === null) {
      return { type: 'ensure-playlist', result: 'error', message: 'playlist response had no id' };
    }
    state.playlistIds[account.slug] = playlistIdText;
    return { type: 'ensure-playlist', result: 'ok' };
  }
  if (action.type === 'listen') {
    const key = `${account.slug}|${context.dateKey}`;
    const already = Number.isInteger(state.listenCounts[key]) ? state.listenCounts[key] : 0;
    if (already > 0) {
      memory.postedListen = true;
    }
    const heard = [];
    for (let index = already; index < action.count; index += 1) {
      const show = action.shows[index % action.shows.length];
      const resolved = await resolveShow(session, state, show, context);
      if (resolved.status !== 'ready') {
        heard.push({
          title: show.title,
          result: resolved.status === 'waiting' ? 'waiting' : 'miss',
        });
        continue;
      }
      const channelIdText = textOf(resolved.channel, 'id_text');
      if (channelIdText === null) {
        heard.push({ title: show.title, result: 'miss' });
        continue;
      }
      const title = show.title;
      const items = await recentItems(session, channelIdText);
      const item = items[0];
      if (item === undefined) {
        heard.push({ title, result: 'no-item' });
        continue;
      }
      const posted = await postListen(session, item, action.secondsCap, memory);
      memory.item = item;
      state.listenCounts[key] = index + 1;
      context.save();
      const queueOnAccount = showQueueMedium(show) === account.medium;
      const queueIdText = queueOnAccount ? await queueIdFor(session, account.medium) : null;
      if (action.queue && queueOnAccount && queueIdText !== null) {
        await addToQueue(session, queueIdText, posted.itemIdText);
      }
      const playlistIdText = state.playlistIds[account.slug];
      if (
        action.playlist &&
        queueOnAccount &&
        typeof playlistIdText === 'string' &&
        playlistIdText !== ''
      ) {
        await addToPlaylist(session, playlistIdText, posted.itemIdText);
      }
      if (action.queueExtra && queueOnAccount && queueIdText !== null && items[1] !== undefined) {
        const extraId = textOf(items[1], 'id_text');
        if (extraId !== null) {
          await addToQueue(session, queueIdText, extraId);
        }
      }
      heard.push({ title, result: 'ok', seconds: posted.seconds });
    }
    const ok = heard.filter((row) => row.result === 'ok').length + Math.min(already, action.count);
    const waiting = heard.some((row) => row.result === 'waiting');
    const result = ok > 0 ? 'ok' : waiting ? 'waiting' : 'miss';
    return { type: 'listen', result, heard };
  }
  if (action.type === 'clip') {
    const itemIdText = textOf(memory.item, 'id_text');
    if (itemIdText === null) {
      return { type: 'clip', result: 'skip' };
    }
    const duration = itemDurationSeconds(memory.item);
    const end = duration !== null && duration < 45 ? Math.min(15, duration) : 45;
    if (end <= 1) {
      return { type: 'clip', result: 'skip' };
    }
    await request(session, 'POST', '/clip', {
      start_time: end === 45 ? 30 : 0,
      end_time: end,
      title: action.title,
      item_id_text: itemIdText,
      sharable_status_id: action.sharableStatusId ?? PRIVATE_SHARABLE_STATUS,
    });
    return { type: 'clip', result: 'ok' };
  }
  if (action.type === 'taste') {
    return { type: 'taste', result: 'seeded' };
  }
  if (action.type === 'directory-add') {
    await request(session, 'POST', '/mq/rss/add/on-demand', {
      url: action.url,
      podcast_index_id: action.podcastIndexId,
    });
    state.directoryAdds.push({
      slug: account.slug,
      week: context.weekKey,
      podcastIndexId: action.podcastIndexId,
      followedUp: false,
      at: context.dateKey,
    });
    context.save();
    return { type: 'directory-add', result: 'ok', podcastIndexId: action.podcastIndexId };
  }
  if (action.type === 'directory-follow-up') {
    const body = await request(session, 'GET', `/channel/podcast-index/${action.podcastIndexId}`);
    const channelIdText = textOf(body, 'id_text');
    if (channelIdText === null) {
      return { type: 'directory-follow-up', result: 'waiting' };
    }
    await followChannel(session, channelIdText);
    const items = await recentItems(session, channelIdText);
    if (items[0] === undefined) {
      return { type: 'directory-follow-up', result: 'no-item' };
    }
    const posted = await postListen(session, items[0], action.secondsCap, memory);
    const row = state.directoryAdds.find(
      (add) => add.slug === account.slug && add.podcastIndexId === action.podcastIndexId
    );
    if (row !== undefined) {
      row.followedUp = true;
    }
    context.save();
    return { type: 'directory-follow-up', result: 'ok', seconds: posted.seconds };
  }
  throw new Error(`Refusing action ${action.type}`);
}

function loadState(file) {
  if (!existsFile(file)) {
    return emptyState();
  }
  const parsed = readJson(file);
  const state = emptyState();
  return { ...state, ...parsed };
}

function existsFile(file) {
  try {
    readFileSync(file);
    return true;
  } catch {
    return false;
  }
}

function saveState(file, state) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
}

async function runAccount(account, state, context) {
  if (account.status !== 'active') {
    return {
      slug: account.slug,
      displayName: account.displayName,
      status: account.status,
      reason: account.reason,
      notes: account.notes,
    };
  }
  let session;
  try {
    const tokens = await login(account.email, context.password, state.sessions[account.slug]);
    state.sessions[account.slug] = tokens.refreshToken;
    context.save();
    session = { accessToken: tokens.accessToken };
  } catch (error) {
    return {
      slug: account.slug,
      displayName: account.displayName,
      status: 'error',
      message: resultError(error),
      notes: account.notes,
    };
  }
  const results = [];
  const memory = { item: null, postedListen: false };
  let listenOk = !account.actions.some((action) => action.type === 'listen');
  for (const action of account.actions) {
    if (!ACTION_TYPES.includes(action.type)) {
      throw new Error(`Refusing action ${action.type}`);
    }
    try {
      const result = await runAction(action, session, state, account, context, memory);
      results.push(result);
      if (action.type === 'listen' && result.result === 'ok') {
        listenOk = true;
      }
    } catch (error) {
      results.push({ type: action.type, result: 'error', message: resultError(error) });
    }
  }
  const playlistId = state.playlistIds[account.slug];
  const playlistReady =
    !account.actions.some((action) => action.type === 'ensure-playlist') ||
    (typeof playlistId === 'string' && playlistId !== '');
  if (listenOk && playlistReady) {
    state.completedDates[account.slug] = context.dateKey;
    context.save();
  }
  return {
    slug: account.slug,
    displayName: account.displayName,
    status: 'active',
    completed: listenOk,
    notes: account.notes,
    results,
  };
}

async function main() {
  if (process.argv.includes('--help')) {
    console.log(
      'node tools/alpha-sim-users/run-day.mjs [--dry-run] [--date=YYYY-MM-DD]\n' +
        'Reads ALPHA_SIM_PASSWORD, ALPHA_SIM_API_BASE, ALPHA_SIM_API_PREFIX, ALPHA_SIM_STATE.'
    );
    return;
  }
  const dryRun = process.argv.includes('--dry-run');
  const profilesPath = process.env.ALPHA_SIM_PROFILES ?? path.join(scriptDir, 'profiles.json');
  const statePath = process.env.ALPHA_SIM_STATE ?? path.join(scriptDir, 'state.json');
  const dateArg = argValue('date');
  const date = dateArg === null ? new Date() : new Date(`${dateArg}T16:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new Error('--date must be YYYY-MM-DD');
  }
  const profiles = readJson(profilesPath);
  const state = loadState(statePath);
  const plan = planDay(profiles, date, state);
  if (dryRun) {
    console.log(JSON.stringify({ dryRun: true, ...plan }));
    return;
  }
  const password = process.env.ALPHA_SIM_PASSWORD ?? '';
  if (password === '') {
    throw new Error('Set ALPHA_SIM_PASSWORD. The script reads it and does not print it.');
  }
  const context = {
    dateKey: plan.date,
    weekKey: plan.week,
    password,
    save() {
      saveState(statePath, state);
    },
  };
  console.log(JSON.stringify({ date: plan.date, week: plan.week, accounts: plan.accounts.length }));
  for (const account of plan.accounts) {
    const line = await runAccount(account, state, context);
    console.log(JSON.stringify(line));
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : 'alpha sim runner failed';
  console.error(message);
  process.exitCode = 1;
});
