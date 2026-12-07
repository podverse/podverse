import { describe, expect, it, vi } from 'vitest';

import { toSyncEventLogAppend } from './syncFailureLog';
import type { SyncJobKind } from './syncJobKinds';
import { planSyncRun } from './syncJobPlan';
import type { SyncJob, SyncJobFailure, SyncJobPriority, SyncQueueState } from './syncQueue';
import { createSyncQueue } from './syncQueue';

const flush = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

type JobOverrides = {
  dedupeKey?: string;
  kind?: SyncJobKind;
  labelKey?: string;
  priority?: SyncJobPriority;
  run: SyncJob['run'];
  timeoutMs?: number;
};

const job = (overrides: JobOverrides): SyncJob => {
  return {
    dedupeKey: overrides.dedupeKey ?? 'account-refresh',
    kind: overrides.kind ?? 'account-refresh',
    labelKey: overrides.labelKey ?? 'sync.job.account',
    run: overrides.run,
    ...(overrides.priority !== undefined ? { priority: overrides.priority } : {}),
    ...(overrides.timeoutMs !== undefined ? { timeoutMs: overrides.timeoutMs } : {}),
  };
};

describe('createSyncQueue', () => {
  it('runs one job at a time even when several are enqueued together', async () => {
    const queue = createSyncQueue();
    let concurrent = 0;
    let maxConcurrent = 0;
    const order: string[] = [];

    const tracked = (kind: string): SyncJob =>
      job({
        dedupeKey: kind,
        run: async () => {
          concurrent += 1;
          maxConcurrent = Math.max(maxConcurrent, concurrent);
          order.push(kind);
          await flush();
          concurrent -= 1;
        },
      });

    queue.enqueue([tracked('a'), tracked('b'), tracked('c')]);
    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(maxConcurrent).toBe(1);
    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('collapses a duplicate that is still waiting instead of running it twice', async () => {
    const queue = createSyncQueue();
    const run = vi.fn(async () => {
      await flush();
    });
    const blocker = vi.fn(async () => {
      await flush();
    });

    queue.enqueue(job({ dedupeKey: 'blocker', kind: 'queue-hydrate', run: blocker }));
    queue.enqueue(job({ dedupeKey: 'subscriptions:1', kind: 'subscriptions-page', run }));
    queue.enqueue(job({ dedupeKey: 'subscriptions:1', kind: 'subscriptions-page', run }));

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('lets a user-priority job overtake background work already waiting', async () => {
    const queue = createSyncQueue();
    const order: string[] = [];

    const tracked = (kind: string, priority?: 'user'): SyncJob =>
      job({
        dedupeKey: kind,
        ...(priority !== undefined ? { priority } : {}),
        run: async () => {
          order.push(kind);
          await flush();
        },
      });

    queue.enqueue(tracked('running'));
    queue.enqueue(tracked('background-1'));
    queue.enqueue(tracked('background-2'));
    queue.enqueue(tracked('user', 'user'));

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(order).toEqual(['running', 'user', 'background-1', 'background-2']);
  });

  it('grows the total when a running job discovers more work', async () => {
    const queue = createSyncQueue();
    const totals: number[] = [];
    queue.subscribe((state: SyncQueueState) => {
      totals.push(state.totalCount);
    });

    queue.enqueue(
      job({
        dedupeKey: 'page:1',
        kind: 'subscriptions-page',
        run: async (context) => {
          context.enqueue([
            job({ dedupeKey: 'page:2', kind: 'subscriptions-page', run: async () => undefined }),
            job({ dedupeKey: 'page:3', kind: 'subscriptions-page', run: async () => undefined }),
          ]);
        },
      })
    );

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(Math.max(...totals)).toBe(3);
  });

  it('skips a failing job, reports it, and finishes the rest of the run', async () => {
    const queue = createSyncQueue();
    const failures: SyncJobFailure[] = [];
    queue.subscribeToFailures((failure) => {
      failures.push(failure);
    });

    const after = vi.fn(async () => undefined);

    queue.enqueue([
      job({
        dedupeKey: 'boom',
        kind: 'followed-playlists',
        run: async () => {
          throw Object.assign(new Error('Request failed'), {
            response: { status: 500 },
          });
        },
      }),
      job({ dedupeKey: 'after', kind: 'queue-hydrate', run: after }),
    ]);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(after).toHaveBeenCalledTimes(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.errorCode).toBe('http_500');
    expect(failures[0]?.isOffline).toBe(false);
  });

  it('records the API body message for an HTTP 400, and the safe replay details', async () => {
    const queue = createSyncQueue();
    const failures: SyncJobFailure[] = [];
    queue.subscribeToFailures((failure) => {
      failures.push(failure);
    });
    const after = vi.fn(async () => undefined);
    const joiMessage = '"events[0].item_id_text" is not allowed to be empty';

    queue.enqueue([
      job({
        dedupeKey: 'replay',
        kind: 'playback-replay',
        run: async () => {
          throw Object.assign(new Error('Request failed with status code 400'), {
            response: { data: { message: joiMessage }, status: 400 },
            syncLogDetails: {
              email: 'listener@example.com',
              event_count: '2',
              queue_id_text: 'queue-1',
              resource_kind: 'add_by_rss, item',
            },
          });
        },
      }),
      job({ dedupeKey: 'after', kind: 'queue-hydrate', run: after }),
    ]);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(after).toHaveBeenCalledTimes(1);
    const failure = failures[0];
    const logged = failure === undefined ? null : toSyncEventLogAppend(failure);
    expect(logged?.errorCode).toBe('http_400');
    expect(logged?.message).toBe(joiMessage);
    expect(logged?.outcome).toBe('failure');
    expect(logged?.details).toEqual({
      event_count: '2',
      queue_id_text: 'queue-1',
      resource_kind: 'add_by_rss, item',
    });
  });

  it('parks the run when a job fails because the network is unreachable', async () => {
    const queue = createSyncQueue();
    const later = vi.fn(async () => undefined);

    queue.enqueue([
      job({
        dedupeKey: 'offline',
        run: async () => {
          throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
        },
      }),
      job({ dedupeKey: 'later', kind: 'queue-hydrate', run: later }),
    ]);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('paused');
    });
    expect(later).not.toHaveBeenCalled();

    queue.setNetworkReachable(true);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('parks the run when the server answers that it is not serving', async () => {
    const queue = createSyncQueue();
    const failures: SyncJobFailure[] = [];
    queue.subscribeToFailures((failure) => {
      failures.push(failure);
    });
    const later = vi.fn(async () => undefined);

    queue.enqueue([
      job({
        dedupeKey: 'gateway',
        run: async () => {
          throw Object.assign(new Error('Request failed'), { response: { status: 503 } });
        },
      }),
      job({ dedupeKey: 'later', kind: 'queue-hydrate', run: later }),
    ]);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('paused');
    });
    // Every remaining job would hit the same wall, so the run waits rather than burning through it.
    expect(later).not.toHaveBeenCalled();
    // The gateway did answer, so this is a reported fault rather than the silence of being offline.
    expect(failures[0]?.errorCode).toBe('http_503');
    expect(failures[0]?.isOffline).toBe(false);

    queue.setNetworkReachable(true);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('gives up on a job that outlives its budget so the queue head cannot wedge', async () => {
    const queue = createSyncQueue({ defaultTimeoutMs: 10 });
    const failures: SyncJobFailure[] = [];
    queue.subscribeToFailures((failure) => {
      failures.push(failure);
    });
    const after = vi.fn(async () => undefined);

    queue.enqueue([
      job({
        dedupeKey: 'hangs',
        run: async (context) => {
          await new Promise<void>((resolve) => {
            context.abortController.signal.addEventListener('abort', () => {
              resolve();
            });
          });
        },
      }),
      job({ dedupeKey: 'after', kind: 'queue-hydrate', run: after }),
    ]);

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(failures[0]?.errorCode).toBe('sync_job_timeout');
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('returns to idle with counters cleared once the queue drains', async () => {
    const queue = createSyncQueue();

    queue.enqueue(job({ dedupeKey: 'only', run: async () => undefined }));
    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(queue.getState()).toEqual({
      activeKind: null,
      activeLabelKey: null,
      completedCount: 0,
      pendingCount: 0,
      status: 'idle',
      totalCount: 0,
    });
  });
});

describe('planSyncRun', () => {
  it('syncs episodes and Add by RSS feeds for a signed-out device but nothing that needs an account', () => {
    const kinds = planSyncRun({ isAuthenticated: false, trigger: 'app-start' }).map(
      (planned) => planned.kind
    );

    expect(kinds).toEqual(['identity-remap', 'channel-items-scan', 'add-by-rss-refresh']);
    expect(kinds).not.toContain('home-livestreams');
  });

  it('adds the account-backed work once signed in', () => {
    const kinds = planSyncRun({ isAuthenticated: true, trigger: 'app-foreground' }).map(
      (planned) => planned.kind
    );

    expect(kinds).toContain('channel-items-scan');
    expect(kinds).toContain('account-refresh');
    expect(kinds).toContain('playback-replay');
    expect(kinds).toContain('queue-hydrate');
    expect(kinds).toContain('add-by-rss-refresh');
    expect(kinds).toContain('home-clips');
    expect(kinds).toContain('home-livestreams');
  });

  it('registers the push device on start and sign-in but not on every foreground', () => {
    const kindsFor = (trigger: 'app-foreground' | 'app-start' | 'sign-in'): string[] =>
      planSyncRun({ isAuthenticated: true, trigger }).map((planned) => planned.kind);

    expect(kindsFor('app-start')).toContain('push-device-registration');
    expect(kindsFor('sign-in')).toContain('push-device-registration');
    expect(kindsFor('app-start')).toContain('auto-download-registration');
    expect(kindsFor('sign-in')).toContain('auto-download-registration');
    expect(kindsFor('app-foreground')).not.toContain('push-device-registration');
    expect(kindsFor('app-foreground')).not.toContain('auto-download-registration');
  });

  it('marks a pull-to-refresh as user work so it overtakes an opportunistic pass', () => {
    const pulled = planSyncRun({ isAuthenticated: true, trigger: 'pull-to-refresh' });
    const foregrounded = planSyncRun({ isAuthenticated: true, trigger: 'app-foreground' });

    expect(pulled.every((planned) => planned.priority === 'user')).toBe(true);
    expect(
      foregrounded
        .filter((planned) => planned.kind !== 'playback-replay')
        .every((planned) => planned.priority === 'background')
    ).toBe(true);
    expect(foregrounded.find((planned) => planned.kind === 'playback-replay')?.priority).toBe(
      'user'
    );
  });

  it('plans playback replay ahead of queue hydrate on the right authenticated triggers', () => {
    const triggersWithReplay = [
      'app-start',
      'sign-in',
      'app-foreground',
      'connectivity-restored',
    ] as const;

    for (const trigger of triggersWithReplay) {
      const planned = planSyncRun({ isAuthenticated: true, trigger });
      const replayIndex = planned.findIndex((job) => job.kind === 'playback-replay');
      const hydrateIndex = planned.findIndex((job) => job.kind === 'queue-hydrate');

      expect(replayIndex).toBeGreaterThan(-1);
      expect(hydrateIndex).toBeGreaterThan(-1);
      expect(replayIndex).toBeLessThan(hydrateIndex);
      expect(planned[replayIndex]?.priority).toBe('user');
    }

    const pullPlanned = planSyncRun({ isAuthenticated: true, trigger: 'pull-to-refresh' });
    expect(pullPlanned.some((job) => job.kind === 'playback-replay')).toBe(false);
  });

  it('plans only add-by-rss-refresh for the Add by RSS pull-to-refresh trigger', () => {
    const planned = planSyncRun({
      isAuthenticated: true,
      trigger: 'add-by-rss-pull-to-refresh',
    });

    expect(planned).toEqual([{ kind: 'add-by-rss-refresh', priority: 'user' }]);
    expect(planSyncRun({ isAuthenticated: false, trigger: 'add-by-rss-pull-to-refresh' })).toEqual([
      { kind: 'add-by-rss-refresh', priority: 'user' },
    ]);
  });

  it('plans the one album-sync job for the listed-feeds trigger, signed in or out', () => {
    expect(planSyncRun({ isAuthenticated: true, trigger: 'add-by-rss-listed-feeds' })).toEqual([
      { kind: 'add-by-rss-listed-feeds', priority: 'background' },
    ]);
    expect(planSyncRun({ isAuthenticated: false, trigger: 'add-by-rss-listed-feeds' })).toEqual([
      { kind: 'add-by-rss-listed-feeds', priority: 'background' },
    ]);
  });

  it('plans only roots, leaving discovered work to the job that finds it', () => {
    const kinds = planSyncRun({ isAuthenticated: true, trigger: 'app-start' }).map(
      (planned) => planned.kind
    );
    const signedOutKinds = planSyncRun({ isAuthenticated: false, trigger: 'app-start' }).map(
      (planned) => planned.kind
    );

    expect(kinds).not.toContain('subscriptions-page');
    expect(kinds).not.toContain('subscriptions-commit');
    expect(kinds).not.toContain('channel-items');
    expect(kinds).not.toContain('add-by-rss-parse');
    expect(kinds).not.toContain('add-by-rss-listed-resolve');
    expect(signedOutKinds).not.toContain('add-by-rss-listed-resolve');
  });

  it('reports when a job starts, finishes, and fails', async () => {
    const queue = createSyncQueue();
    const events: Array<{ errorCode?: string; kind: string; phase: string }> = [];
    queue.subscribeToJobBounds((event) => {
      events.push(
        event.errorCode === undefined
          ? { kind: event.kind, phase: event.phase }
          : { errorCode: event.errorCode, kind: event.kind, phase: event.phase }
      );
    });

    queue.enqueue(
      job({
        dedupeKey: 'ok',
        run: async () => undefined,
      })
    );
    queue.enqueue(
      job({
        dedupeKey: 'bad',
        kind: 'queue-hydrate',
        run: async () => {
          throw new Error('nope');
        },
      })
    );

    await vi.waitFor(() => {
      expect(queue.getState().status).toBe('idle');
    });

    expect(events.map((event) => event.phase)).toEqual([
      'started',
      'finished',
      'started',
      'failed',
    ]);
    expect(events[0]).toEqual({ kind: 'account-refresh', phase: 'started' });
    expect(events[1]).toEqual({ kind: 'account-refresh', phase: 'finished' });
    expect(events[2]).toEqual({ kind: 'queue-hydrate', phase: 'started' });
    expect(events[3]?.phase).toBe('failed');
    expect(events[3]?.kind).toBe('queue-hydrate');
    expect(events[3]?.errorCode?.length).toBeGreaterThan(0);
  });
});
