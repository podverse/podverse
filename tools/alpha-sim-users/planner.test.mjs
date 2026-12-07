import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ACTION_TYPES,
  catalogShowAction,
  countedListenSeconds,
  isoWeekKey,
  parseMediaDurationSeconds,
  planDay,
} from './planner.mjs';

const profiles = JSON.parse(
  readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'profiles.json'), 'utf8')
);

const sunday = new Date('2026-11-29T16:00:00.000Z');
const monday = new Date('2026-11-30T16:00:00.000Z');

function accountNamed(plan, slug) {
  const account = plan.accounts.find((row) => row.slug === slug);
  assert.ok(account, slug);
  return account;
}

function actionNamed(account, type) {
  return account.actions.find((action) => action.type === type);
}

describe('alpha sim day plan', () => {
  it('uses the ISO week of the Thursday in that week', () => {
    assert.equal(isoWeekKey(new Date('2026-01-01T00:00:00.000Z')), '2026-W01');
    assert.equal(isoWeekKey(sunday), '2026-W48');
  });

  it('keeps Sunday activity on the daily accounts and rests the weekday ones', () => {
    const plan = planDay(profiles, sunday, {});
    assert.equal(plan.accounts.length, 20);
    assert.equal(accountNamed(plan, 'podfather-daily').status, 'active');
    assert.equal(accountNamed(plan, 'no-agenda-regular').status, 'active');
    assert.equal(accountNamed(plan, 'commute-brief').status, 'rest');
    assert.equal(accountNamed(plan, 'commute-brief').reason, 'inactive');
    assert.equal(accountNamed(plan, 'light-member').status, 'rest');
    assert.equal(accountNamed(plan, 'album-skimmer').status, 'rest');
  });

  it('skips an account that already finished that UTC date', () => {
    const plan = planDay(profiles, sunday, {
      completedDates: { 'podfather-daily': '2026-11-29' },
    });
    const account = accountNamed(plan, 'podfather-daily');
    assert.equal(account.status, 'done');
    assert.equal(account.reason, 'already-ran');
    assert.deepEqual(account.actions, []);
  });

  it('puts queue and playlist on every listen, and both comedy shows on the trio', () => {
    const plan = planDay(profiles, monday, {});
    for (const slug of ['evening-comedy', 'comedy-regular', 'comedy-wind-down']) {
      const follow = actionNamed(accountNamed(plan, slug), 'follow-shows');
      assert.deepEqual(
        follow.shows.map((show) => show.title),
        ["Conan O'Brien Needs a Friend", 'SmartLess']
      );
      assert.deepEqual(
        follow.shows.map((show) => show.podcastIndexId),
        [503644, 150970]
      );
    }
    const listen = actionNamed(accountNamed(plan, 'podfather-daily'), 'listen');
    assert.equal(listen.queue, true);
    assert.equal(listen.playlist, true);
    assert.ok(listen.shows.some((show) => show.title === 'No Agenda Show'));
    assert.ok(listen.shows.some((show) => show.podcastIndexId === 920666));
    assert.ok(actionNamed(accountNamed(plan, 'clip-saver'), 'clip'));
    assert.equal(actionNamed(accountNamed(plan, 'podfather-daily'), 'clip'), undefined);
    const types = new Set(
      plan.accounts.flatMap((account) => account.actions.map((action) => action.type))
    );
    for (const type of types) {
      assert.ok(ACTION_TYPES.includes(type), type);
    }
    for (const blocked of ['notification', 'billing', 'boost', 'purchase', 'parse']) {
      assert.equal(types.has(blocked), false);
    }
  });

  it('retries shows that were not followed and ignores a slug-wide follow flag', () => {
    const partial = planDay(profiles, monday, {
      followedShowIds: { 'evening-comedy': [503644] },
      bootstrapped: ['evening-comedy'],
    });
    const follow = actionNamed(accountNamed(partial, 'evening-comedy'), 'follow-shows');
    assert.deepEqual(
      follow.shows.map((show) => show.podcastIndexId),
      [150970]
    );
    const finished = planDay(profiles, monday, {
      followedShowIds: { 'evening-comedy': [503644, 150970] },
      bootstrapped: ['evening-comedy'],
    });
    assert.equal(actionNamed(accountNamed(finished, 'evening-comedy'), 'follow-shows'), undefined);
    const listen = actionNamed(accountNamed(finished, 'evening-comedy'), 'listen');
    assert.equal(listen.shows.length, 2);
  });

  it('asks for an add until that Podcast Index id is already queued', () => {
    assert.equal(catalogShowAction(227573, false, []), 'add');
    assert.equal(
      catalogShowAction(227573, false, [
        { podcastIndexId: 227573, url: 'https://podnews.net/rss' },
      ]),
      'waiting'
    );
    assert.equal(catalogShowAction(227573, true, []), 'ready');
  });

  it('allows one ready directory add per week and skips an empty candidate', () => {
    const sharedShow = {
      title: 'No Agenda Show',
      podcastIndexId: 5926064,
      url: 'https://feeds.noagendaassets.com/noagenda.xml',
    };
    const synthetic = {
      sharedShows: [sharedShow],
      accounts: [
        {
          slug: 'first-add',
          displayName: 'First Add',
          active: true,
          weekdays: [1],
          medium: 'av',
          listenCount: 1,
          secondsCap: 300,
          clip: false,
          queueExtra: false,
          useSharedShows: true,
          shows: [],
          personName: null,
          directoryAdd: {
            url: 'https://feeds.example.com/first.xml',
            podcastIndexId: 11,
            relatedShowTitle: 'No Agenda',
          },
        },
        {
          slug: 'second-add',
          displayName: 'Second Add',
          active: true,
          weekdays: [1],
          medium: 'av',
          listenCount: 1,
          secondsCap: 300,
          clip: false,
          queueExtra: false,
          useSharedShows: true,
          shows: [],
          personName: null,
          directoryAdd: {
            url: 'https://feeds.example.com/second.xml',
            podcastIndexId: 22,
            relatedShowTitle: 'No Agenda',
          },
        },
        {
          slug: 'empty-add',
          displayName: 'Empty Add',
          active: true,
          weekdays: [1],
          medium: 'av',
          listenCount: 1,
          secondsCap: 300,
          clip: false,
          queueExtra: false,
          useSharedShows: true,
          shows: [],
          personName: null,
          directoryAdd: { url: '', podcastIndexId: null, relatedShowTitle: 'No Agenda Show' },
        },
      ],
    };
    const plan = planDay(synthetic, monday, {});
    assert.equal(actionNamed(accountNamed(plan, 'first-add'), 'directory-add').podcastIndexId, 11);
    assert.equal(actionNamed(accountNamed(plan, 'second-add'), 'directory-add'), undefined);
    assert.equal(actionNamed(accountNamed(plan, 'empty-add'), 'directory-add'), undefined);
    assert.equal(accountNamed(plan, 'empty-add').notes.length, 1);

    const blocked = planDay(synthetic, monday, {
      directoryAdds: [{ slug: 'someone', week: '2026-W49', podcastIndexId: 1, followedUp: true }],
    });
    assert.equal(blocked.week, '2026-W49');
    assert.equal(actionNamed(accountNamed(blocked, 'first-add'), 'directory-add'), undefined);
  });

  it('rests an inactive account', () => {
    const plan = planDay(
      {
        sharedShows: [],
        accounts: [
          {
            ...profiles.accounts[0],
            active: false,
          },
        ],
      },
      monday,
      {}
    );
    assert.equal(plan.accounts[0].status, 'rest');
    assert.equal(plan.accounts[0].reason, 'inactive');
  });

  it('caps a counted listen at half the episode and at the profile cap', () => {
    assert.equal(countedListenSeconds(null, 300), 300);
    assert.equal(countedListenSeconds(100, 300), 50);
    assert.equal(countedListenSeconds(1000, 300), 300);
    assert.equal(countedListenSeconds(1000, 60), 60);
    assert.equal(parseMediaDurationSeconds('1:02:03'), 3723);
    assert.equal(parseMediaDurationSeconds('5:00'), 300);
    assert.equal(parseMediaDurationSeconds('0'), null);
  });
});
