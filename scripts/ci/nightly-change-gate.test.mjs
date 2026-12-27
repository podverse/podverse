import assert from 'node:assert/strict';
import test from 'node:test';

import {
  classifyWorkflowRun,
  evaluateChangeGate,
  isDocsOnlyPath,
  isMobileRelevantPath,
  isScheduledHour,
  matchesPathPattern,
  selectBaselinesFromRuns,
} from './nightly-change-gate.mjs';

// 09:00 UTC is 04:00 America/Chicago during CDT; 10:00 UTC is 04:00 during CST.
const SUMMER_0400_CENTRAL = new Date('2026-07-15T09:00:00.000Z');
const WINTER_0400_CENTRAL = new Date('2026-01-15T10:00:00.000Z');
const SUMMER_1200_CENTRAL = new Date('2026-07-15T17:00:00.000Z');
const SHA = 'b'.repeat(40);
const PREVIOUS_SHA = 'a'.repeat(40);

test('schedule guard accepts 04:00 Central across daylight saving time only', () => {
  assert.equal(isScheduledHour(SUMMER_0400_CENTRAL), true);
  assert.equal(isScheduledHour(WINTER_0400_CENTRAL), true);
  assert.equal(isScheduledHour(SUMMER_1200_CENTRAL), false);
});

test('outside-window scheduled run skips with a reason', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_1200_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    changedSinceLastTest: ['apps/web/src/page.ts'],
  });
  assert.equal(result.runSuite, false);
  assert.equal(result.runMobile, false);
  assert.equal(result.skipReason, 'outside-window');
});

test('manual dispatch bypasses the change gate and runs every suite', () => {
  const result = evaluateChangeGate({
    eventName: 'workflow_dispatch',
    sha: PREVIOUS_SHA,
    ref: 'feature/example',
    now: SUMMER_1200_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: PREVIOUS_SHA,
    changedSinceLastTest: ['docs/testing/NIGHTLY-E2E.md'],
  });
  assert.equal(result.runSuite, true);
  assert.equal(result.runMobile, true);
  assert.equal(result.skipReason, null);
});

test('unchanged commit skips as no-changes', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: SHA,
    lastMobileSha: SHA,
  });
  assert.equal(result.runSuite, false);
  assert.equal(result.runMobile, false);
  assert.equal(result.skipReason, 'no-changes');
});

test('docs-only change skips with docs-only reason', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: PREVIOUS_SHA,
    changedSinceLastTest: ['docs/testing/NIGHTLY-E2E.md', 'README.md', '.llm/plans/note.md'],
  });
  assert.equal(result.runSuite, false);
  assert.equal(result.skipReason, 'docs-only');
});

test('code, config, workflow, lockfile, and unknown paths run fail closed', () => {
  const cases = [
    ['api_code', ['apps/api/src/route.ts']],
    ['root_config', ['package.json', 'package-lock.json']],
    ['workflow', ['.github/workflows/nightly-e2e.yml']],
    ['unknown_path', ['new-area/fixture.bin']],
  ];
  for (const [label, changedPaths] of cases) {
    const result = evaluateChangeGate({
      eventName: 'schedule',
      sha: SHA,
      ref: 'refs/heads/develop',
      now: SUMMER_0400_CENTRAL,
      lastTestedSha: PREVIOUS_SHA,
      lastMobileSha: PREVIOUS_SHA,
      changedSinceLastTest: changedPaths,
      changedSinceLastMobile: changedPaths,
    });
    assert.equal(result.runSuite, true, `${label}: suite should run`);
    assert.equal(result.runMobile, true, `${label}: mobile should fail closed and run`);
  }
});

test('mobile-only change runs suite and mobile', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: PREVIOUS_SHA,
    changedSinceLastTest: ['apps/mobile/src/queue.ts'],
    changedSinceLastMobile: ['apps/mobile/src/queue.ts'],
  });
  assert.equal(result.runSuite, true);
  assert.equal(result.runMobile, true);
});

test('web-only change runs web/API but skips mobile', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: PREVIOUS_SHA,
    changedSinceLastTest: ['apps/web/src/page.ts', 'apps/management-web/src/page.tsx'],
    changedSinceLastMobile: ['apps/web/src/page.ts', 'apps/management-web/src/page.tsx'],
  });
  assert.equal(result.runSuite, true);
  assert.equal(result.runMobile, false);
  assert.equal(result.mobileSkipReason, 'mobile-not-relevant');
});

test('mobile gate compares against the last mobile run, not only the last suite run', () => {
  const result = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: 'c'.repeat(40),
    changedSinceLastTest: ['apps/web/src/page.ts'],
    changedSinceLastMobile: ['apps/web/src/page.ts', 'apps/api/src/route.ts'],
  });
  assert.equal(result.runSuite, true);
  assert.equal(result.runMobile, true);
});

test('missing baseline or failed diff runs fail closed', () => {
  const noBaseline = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
  });
  assert.equal(noBaseline.runSuite, true);
  assert.equal(noBaseline.runMobile, true);

  const failedDiff = evaluateChangeGate({
    eventName: 'schedule',
    sha: SHA,
    ref: 'refs/heads/develop',
    now: SUMMER_0400_CENTRAL,
    lastTestedSha: PREVIOUS_SHA,
    lastMobileSha: PREVIOUS_SHA,
    changedSinceLastTest: null,
    changedSinceLastMobile: null,
  });
  assert.equal(failedDiff.runSuite, true);
  assert.equal(failedDiff.runMobile, true);
});

test('path rules classify docs, mobile, web, and unknown paths', () => {
  assert.equal(isDocsOnlyPath('docs/testing/NIGHTLY-E2E.md'), true);
  assert.equal(isDocsOnlyPath('LICENSE'), true);
  assert.equal(isDocsOnlyPath('.cursor/rules/test.mdc'), true);
  assert.equal(isDocsOnlyPath('apps/api/src/index.ts'), false);
  assert.equal(matchesPathPattern('README.md', '**/*.md'), true);
  assert.equal(isMobileRelevantPath('apps/mobile/src/home.ts'), true);
  assert.equal(isMobileRelevantPath('packages/playback-core/src/index.ts'), true);
  assert.equal(isMobileRelevantPath('scripts/mobile/e2e-test.sh'), true);
  assert.equal(isMobileRelevantPath('apps/api/src/index.ts'), true);
  assert.equal(isMobileRelevantPath('apps/web/src/page.ts'), false);
  assert.equal(isMobileRelevantPath('unknown/path.bin'), true);
});

test('baseline selection ignores cancelled, skipped, and web-only runs for mobile', () => {
  const runs = [
    {
      databaseId: 4,
      headSha: 'd'.repeat(40),
      headBranch: 'develop',
      conclusion: 'success',
      createdAt: '2026-07-14T09:00:00Z',
      jobs: [
        { name: 'web-api', conclusion: 'skipped' },
        { name: 'mobile-ios', conclusion: 'skipped' },
      ],
    },
    {
      databaseId: 3,
      headSha: 'c'.repeat(40),
      headBranch: 'develop',
      conclusion: 'cancelled',
      createdAt: '2026-07-13T09:00:00Z',
      jobs: [
        { name: 'web-api', conclusion: 'cancelled' },
        { name: 'mobile-ios', conclusion: 'cancelled' },
      ],
    },
    {
      databaseId: 2,
      headSha: 'b'.repeat(40),
      headBranch: 'develop',
      conclusion: 'success',
      createdAt: '2026-07-12T09:00:00Z',
      jobs: [
        { name: 'web-api', conclusion: 'success' },
        { name: 'mobile-ios', conclusion: 'skipped' },
      ],
    },
    {
      databaseId: 1,
      headSha: 'a'.repeat(40),
      headBranch: 'develop',
      conclusion: 'failure',
      createdAt: '2026-07-11T09:00:00Z',
      jobs: [
        { name: 'web-api', conclusion: 'success' },
        { name: 'mobile-ios', conclusion: 'failure' },
      ],
    },
  ];
  const classified = runs.map(classifyWorkflowRun);
  assert.equal(classified.find((run) => run.headSha === 'd'.repeat(40)).suiteRan, false);
  const baselines = selectBaselinesFromRuns(runs, 'develop');
  assert.equal(baselines.lastTestedSha, 'b'.repeat(40));
  assert.equal(baselines.lastMobileSha, 'a'.repeat(40));
});

test('classifies split nightly web/API jobs as suite runs', () => {
  const splitRun = {
    databaseId: 11,
    headSha: '1'.repeat(40),
    headBranch: 'develop',
    conclusion: 'success',
    createdAt: '2026-07-17T09:00:00Z',
    jobs: [
      { name: 'unit-tests', conclusion: 'skipped' },
      { name: 'api-integration', conclusion: 'skipped' },
      { name: 'web-e2e-shard-2', conclusion: 'success' },
      { name: 'web-variants-and-mgmt-e2e', conclusion: 'skipped' },
      { name: 'mobile-ios', conclusion: 'skipped' },
    ],
  };
  const classified = classifyWorkflowRun(splitRun);
  assert.equal(classified.suiteRan, true);
  assert.equal(classified.mobileRan, false);
  assert.equal(selectBaselinesFromRuns([splitRun], 'develop').lastTestedSha, '1'.repeat(40));
});

test('classifies device-cloud mobile jobs as mobile runs for baselines', () => {
  const cloudRun = {
    databaseId: 9,
    headSha: 'e'.repeat(40),
    headBranch: 'develop',
    conclusion: 'success',
    createdAt: '2026-07-15T09:00:00Z',
    jobs: [
      { name: 'web-api', conclusion: 'skipped' },
      { name: 'mobile-cloud-ios-shard-1', conclusion: 'success' },
      { name: 'mobile-cloud-ios-shard-2', conclusion: 'skipped' },
      { name: 'mobile-cloud-android-shard-1', conclusion: 'cancelled' },
      { name: 'mobile-cloud-android-shard-2', conclusion: 'skipped' },
    ],
  };
  const classified = classifyWorkflowRun(cloudRun);
  assert.equal(classified.suiteRan, false);
  assert.equal(classified.mobileRan, true);
  assert.equal(selectBaselinesFromRuns([cloudRun], 'develop').lastMobileSha, 'e'.repeat(40));
});

test('still classifies legacy unsharded mobile-cloud job names as mobile runs', () => {
  const cloudRun = {
    databaseId: 11,
    headSha: '1'.repeat(40),
    headBranch: 'develop',
    conclusion: 'success',
    createdAt: '2026-07-15T09:00:00Z',
    jobs: [
      { name: 'mobile-cloud-ios', conclusion: 'success' },
      { name: 'mobile-cloud-android', conclusion: 'skipped' },
    ],
  };
  assert.equal(classifyWorkflowRun(cloudRun).mobileRan, true);
});

test('ignores setup-only runs when selecting last-tested and last-mobile baselines', () => {
  const setupRun = {
    databaseId: 10,
    headSha: 'f'.repeat(40),
    headBranch: 'develop',
    conclusion: 'success',
    createdAt: '2026-07-16T09:00:00Z',
    jobs: [
      { name: 'guard', conclusion: 'success' },
      { name: 'setup-check', conclusion: 'success' },
    ],
  };
  const classified = classifyWorkflowRun(setupRun);
  assert.equal(classified.suiteRan, false);
  assert.equal(classified.mobileRan, false);
  assert.deepEqual(selectBaselinesFromRuns([setupRun], 'develop'), {
    lastTestedSha: null,
    lastMobileSha: null,
  });
});
