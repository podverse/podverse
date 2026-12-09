import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ACTION_TYPES,
  assignmentsAt,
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

function idsOf(shows) {
  return shows.map((show) => show.podcastIndexId);
}

function assignmentNamed(rows, slug) {
  const row = rows.find((item) => item.slug === slug);
  assert.ok(row, slug);
  return row;
}

describe('alpha sim day plan', () => {
  it('uses the ISO week of the Thursday in that week', () => {
    assert.equal(isoWeekKey(new Date('2026-01-01T00:00:00.000Z')), '2026-W01');
    assert.equal(isoWeekKey(sunday), '2026-W48');
    assert.equal(isoWeekKey(monday), '2026-W49');
  });

  it('keeps Sunday activity on the daily accounts and rests the weekday ones', () => {
    const plan = planDay(profiles, sunday, {});
    assert.equal(plan.accounts.length, 20);
    assert.equal(accountNamed(plan, 'podfather-daily').status, 'active');
    assert.equal(accountNamed(plan, 'no-agenda-regular').status, 'active');
    assert.equal(accountNamed(plan, 'commute-brief').status, 'rest');
    assert.equal(accountNamed(plan, 'commute-brief').reason, 'weekday');
    assert.equal(accountNamed(plan, 'light-member').status, 'rest');
    assert.equal(accountNamed(plan, 'light-member').reason, 'weekday');
    assert.equal(accountNamed(plan, 'album-skimmer').status, 'rest');
    assert.equal(accountNamed(plan, 'album-skimmer').reason, 'weekday');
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

  it('follows the whole assignment on the first active day', () => {
    const plan = planDay(profiles, sunday, {});
    const assigned = assignmentNamed(assignmentsAt(profiles, sunday), 'podfather-daily');
    const follow = actionNamed(accountNamed(plan, 'podfather-daily'), 'follow-shows');
    assert.deepEqual(idsOf(follow.shows), idsOf(assigned.shows));
    assert.equal(actionNamed(accountNamed(plan, 'podfather-daily'), 'unfollow-shows'), undefined);
    const listen = actionNamed(accountNamed(plan, 'podfather-daily'), 'listen');
    assert.equal(listen.queue, true);
    assert.equal(listen.playlist, true);
    assert.ok(listen.shows.some((show) => show.title === 'No Agenda Show'));
    assert.ok(listen.shows.some((show) => show.podcastIndexId === 920666));
    const mondayPlan = planDay(profiles, monday, {});
    assert.ok(actionNamed(accountNamed(mondayPlan, 'clip-saver'), 'clip'));
    assert.equal(actionNamed(accountNamed(mondayPlan, 'podfather-daily'), 'clip'), undefined);
    const types = new Set(
      mondayPlan.accounts.flatMap((account) => account.actions.map((action) => action.type))
    );
    for (const type of types) {
      assert.ok(ACTION_TYPES.includes(type), type);
    }
    for (const blocked of ['notification', 'billing', 'boost', 'purchase', 'parse']) {
      assert.equal(types.has(blocked), false);
    }
  });

  it('retries shows that were not followed and rotates one show per group', () => {
    const start = assignmentNamed(assignmentsAt(profiles, sunday), 'evening-comedy');
    const next = assignmentNamed(assignmentsAt(profiles, monday), 'evening-comedy');
    const startIds = idsOf(start.shows);
    const nextIds = idsOf(next.shows);
    const dropped = startIds.filter((id) => !nextIds.includes(id));
    const added = nextIds.filter((id) => !startIds.includes(id));
    assert.equal(dropped.length, 1);
    assert.equal(added.length, 1);
    const partial = planDay(profiles, monday, {
      followedShowIds: { 'evening-comedy': startIds.slice(0, startIds.length - 1) },
    });
    const follow = actionNamed(accountNamed(partial, 'evening-comedy'), 'follow-shows');
    assert.ok(idsOf(follow.shows).includes(startIds[startIds.length - 1]));
    assert.ok(idsOf(follow.shows).includes(added[0]));
    const held = planDay(profiles, sunday, {
      followedShowIds: { 'evening-comedy': startIds },
    });
    assert.equal(actionNamed(accountNamed(held, 'evening-comedy'), 'follow-shows'), undefined);
    const rotated = planDay(profiles, monday, {
      followedShowIds: { 'evening-comedy': [...startIds, 999999] },
    });
    const unfollow = actionNamed(accountNamed(rotated, 'evening-comedy'), 'unfollow-shows');
    assert.deepEqual(idsOf(unfollow.shows), dropped);
    const followRotated = actionNamed(accountNamed(rotated, 'evening-comedy'), 'follow-shows');
    assert.deepEqual(idsOf(followRotated.shows), added);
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
    const shows = [1, 2, 3, 4, 5].map((podcastIndexId) => ({
      title: `Show ${podcastIndexId}`,
      podcastIndexId,
      url: `https://feeds.example.com/${podcastIndexId}.xml`,
      kind: 'podcast',
    }));
    const member = (slug, displayName, arcStart, miss, directoryAdd) => ({
      slug,
      displayName,
      active: true,
      weekdays: [1],
      medium: 'av',
      listenCount: 1,
      secondsCap: 300,
      clip: false,
      queueExtra: false,
      personName: null,
      directoryAdd,
      memberships: [{ id: 'sample', arcStart, miss }],
    });
    const synthetic = {
      epochDate: '2026-11-23',
      groups: { sample: { shows } },
      accounts: [
        member('first-add', 'First Add', 0, 3, {
          url: 'https://feeds.example.com/first.xml',
          podcastIndexId: 11,
          relatedShowTitle: 'Show 4',
        }),
        member('second-add', 'Second Add', 3, 1, {
          url: 'https://feeds.example.com/second.xml',
          podcastIndexId: 22,
          relatedShowTitle: 'Show 1',
        }),
        member('empty-add', 'Empty Add', 4, 1, {
          url: '',
          podcastIndexId: null,
          relatedShowTitle: 'Show 1',
        }),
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
    const raw = structuredClone(profiles);
    raw.accounts[0].active = false;
    const plan = planDay(raw, monday, {});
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

  it('keeps every pair co-held and leaves each account missing neighbors', () => {
    const later = new Date(sunday.getTime() + 49 * 24 * 60 * 60 * 1000);
    for (const date of [sunday, monday, later]) {
      const rows = assignmentsAt(profiles, date);
      for (const [groupId, group] of Object.entries(profiles.groups)) {
        const members = rows.filter((row) => row.memberships.some((item) => item.id === groupId));
        assert.ok(members.length >= 5, groupId);
        for (let left = 0; left < group.shows.length; left += 1) {
          for (let right = left + 1; right < group.shows.length; right += 1) {
            const idA = group.shows[left].podcastIndexId;
            const idB = group.shows[right].podcastIndexId;
            const holders = members.filter((row) => {
              const slice = row.memberships.find((item) => item.id === groupId);
              const followed = new Set(idsOf(slice.followed));
              return followed.has(idA) && followed.has(idB);
            });
            assert.ok(holders.length >= 3, `${groupId} ${idA} ${idB}`);
          }
        }
      }
      for (const row of rows) {
        for (const membership of row.memberships) {
          assert.ok(membership.missing.length >= 3, row.slug);
        }
        const missingPodcasts = row.memberships
          .filter((membership) => membership.id !== 'music')
          .flatMap((membership) => membership.missing)
          .filter((show) => show.kind === 'podcast');
        if (row.medium === 'av') {
          assert.ok(missingPodcasts.length >= 5, row.slug);
        }
        if (row.memberships.some((membership) => membership.id === 'music')) {
          const missingAlbums = row.memberships
            .find((membership) => membership.id === 'music')
            .missing.filter((show) => show.kind === 'album');
          assert.ok(missingAlbums.length >= 1, row.slug);
        }
      }
    }
    const start = assignmentsAt(profiles, sunday);
    assert.equal(start.length, 20);
    assert.equal(start.filter((row) => row.memberships.length === 2).length, 10);
    assert.equal(
      start.filter(
        (row) =>
          row.medium === 'music' &&
          row.memberships.length === 1 &&
          row.memberships[0].id === 'music'
      ).length,
      3
    );
    const pool = Object.values(profiles.groups).reduce((sum, group) => sum + group.shows.length, 0);
    assert.equal(pool, 108);
    const music = profiles.groups.music.shows;
    for (let index = 0; index < music.length; index += 1) {
      const window = [0, 1, 2].map((offset) => music[(index + offset) % music.length]);
      assert.ok(window.some((show) => show.kind === 'album'));
      assert.ok(window.some((show) => show.kind === 'artist'));
    }
    const next = assignmentsAt(profiles, monday);
    for (const row of start) {
      const after = assignmentNamed(next, row.slug);
      for (const membership of row.memberships) {
        const laterMembership = after.memberships.find((item) => item.id === membership.id);
        const beforeIds = new Set(idsOf(membership.followed));
        const afterIds = new Set(idsOf(laterMembership.followed));
        const changed = [
          ...[...beforeIds].filter((id) => !afterIds.has(id)),
          ...[...afterIds].filter((id) => !beforeIds.has(id)),
        ];
        assert.equal(changed.length, 2, `${row.slug} ${membership.id}`);
      }
    }
  });
});
