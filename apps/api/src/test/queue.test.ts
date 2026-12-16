import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PLAYBACK_REPLAY_BATCH_LIMIT } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { QueuePlaybackCreateRequiresMembershipError } from '@podverse/orm';

import {
  authHeaders,
  getBaseApiUrl,
  startTestApp,
  stopTestApp,
  TEST_USER_ACCOUNT_ID_TEXT,
} from './helpers/index.js';

const TEST_EMAIL = 'queue-test@example.com';
const TEST_USER_ID = 1;
const OTHER_USER_ID = 2;
const QUEUE_ID_TEXT = 'test-queue-abc';
const CLIP_ID_TEXT = 'q-clip-1';
const ITEM_ID_TEXT = 'q-item-1';
const SOUNDBITE_ID_TEXT = 'q-sb-1';
const ADD_RSS_HASH = 'rss-hash-1';

function buildDefaultAccountForQueueTests() {
  return {
    id: TEST_USER_ID,
    id_text: TEST_USER_ACCOUNT_ID_TEXT,
    account_credentials: { email: TEST_EMAIL },
    account_membership_status: {
      membership_expires_at: new Date(Date.now() + 86400000 * 365),
    },
  };
}

function buildExpiredAccountForQueueTests() {
  return {
    ...buildDefaultAccountForQueueTests(),
    account_membership_status: {
      membership_expires_at: new Date(Date.now() - 86400000),
    },
  };
}

function defaultQueueGetByIdTextResponse(): {
  id: number;
  queue_id_text: string;
  account: { id: number };
} {
  return {
    id: 1,
    queue_id_text: QUEUE_ID_TEXT,
    account: { id: TEST_USER_ID },
  };
}

const {
  queueGetByIdTextMock,
  queueGetAllPrivateMock,
  queueUpdateIsActiveMock,
  qrGetAllByAccountAbridgedMock,
  qrGetNowPlayingMock,
  qrPromoteUpcomingMock,
  qrGetAllUpcomingMock,
  qrGetHistoryPaginatedMock,
  qrReplayPlaybackEventsMock,
  qrAddClipNowPlayingMock,
  qrAddClipNextMock,
  qrAddClipLastMock,
  qrAddClipBetweenMock,
  qrAddClipHistoryMock,
  qrRemoveClipMock,
  qrAddItemNowPlayingMock,
  qrAddItemNextMock,
  qrAddItemLastMock,
  qrAddItemBetweenMock,
  qrAddItemHistoryMock,
  qrRemoveItemMock,
  qrAddRssNowPlayingMock,
  qrAddRssNextMock,
  qrAddRssLastMock,
  qrAddRssBetweenMock,
  qrAddRssHistoryMock,
  qrRemoveRssMock,
  qrAddSbNowPlayingMock,
  qrAddSbNextMock,
  qrAddSbLastMock,
  qrAddSbBetweenMock,
  qrAddSbHistoryMock,
  qrRemoveSbMock,
  getAccountMock,
} = vi.hoisted(() => ({
  queueGetByIdTextMock: vi.fn(
    async (
      _id: string
    ): Promise<{
      id: number;
      queue_id_text: string;
      account: { id: number };
    }> => defaultQueueGetByIdTextResponse()
  ),
  queueGetAllPrivateMock: vi.fn(async () => [{ id: 1, queue_id_text: QUEUE_ID_TEXT }]),
  queueUpdateIsActiveMock: vi.fn(async () => {}),
  qrGetAllByAccountAbridgedMock: vi.fn(async () => [
    { queue_id: 1, some_field: 'a', nullish: null },
  ]),
  qrGetNowPlayingMock: vi.fn(async () => ({ id: 1, resource: 'now' })),
  qrPromoteUpcomingMock: vi.fn(async () => ({ id: 1, list_position: '0' })),
  qrGetAllUpcomingMock: vi.fn(async () => [{ id: 2 }]),
  qrGetHistoryPaginatedMock: vi.fn(async () => [[{ id: 3 }], 1]),
  qrReplayPlaybackEventsMock: vi.fn(async () => [{ id: 10 }]),
  qrAddClipNowPlayingMock: vi.fn(async () => ({ id: 1 })),
  qrAddClipNextMock: vi.fn(async () => ({ id: 1 })),
  qrAddClipLastMock: vi.fn(async () => ({ id: 1 })),
  qrAddClipBetweenMock: vi.fn(async () => ({ id: 1 })),
  qrAddClipHistoryMock: vi.fn(async () => ({ id: 1 })),
  qrRemoveClipMock: vi.fn(async () => {}),
  qrAddItemNowPlayingMock: vi.fn(async () => ({ id: 1 })),
  qrAddItemNextMock: vi.fn(async () => ({ id: 1 })),
  qrAddItemLastMock: vi.fn(async () => ({ id: 1 })),
  qrAddItemBetweenMock: vi.fn(async () => ({ id: 1 })),
  qrAddItemHistoryMock: vi.fn(async () => ({ id: 1 })),
  qrRemoveItemMock: vi.fn(async () => {}),
  qrAddRssNowPlayingMock: vi.fn(async () => ({ id: 1 })),
  qrAddRssNextMock: vi.fn(async () => ({ id: 1 })),
  qrAddRssLastMock: vi.fn(async () => ({ id: 1 })),
  qrAddRssBetweenMock: vi.fn(async () => ({ id: 1 })),
  qrAddRssHistoryMock: vi.fn(async () => ({ id: 1 })),
  qrRemoveRssMock: vi.fn(async () => {}),
  qrAddSbNowPlayingMock: vi.fn(async () => ({ id: 1 })),
  qrAddSbNextMock: vi.fn(async () => ({ id: 1 })),
  qrAddSbLastMock: vi.fn(async () => ({ id: 1 })),
  qrAddSbBetweenMock: vi.fn(async () => ({ id: 1 })),
  qrAddSbHistoryMock: vi.fn(async () => ({ id: 1 })),
  qrRemoveSbMock: vi.fn(async () => {}),
  getAccountMock: vi.fn(async () => buildDefaultAccountForQueueTests()),
}));

function queueOwnedBy(ownerId: number) {
  return {
    id: 1,
    queue_id_text: QUEUE_ID_TEXT,
    account: { id: ownerId },
  };
}

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  class MockCategoryService {
    async setCategoryCache(): Promise<void> {}
  }

  class MockAccountService {
    get = getAccountMock;
  }

  class MockQueueService {
    getByIdText = queueGetByIdTextMock;
    getAllPrivate = queueGetAllPrivateMock;
    updateIsActiveQueue = queueUpdateIsActiveMock;
  }

  class MockChannelVerifiedPublisherService {
    getPublisherSummaries = vi.fn(async () => []);
  }

  class MockQueueResourceService {
    getAllByAccountAbridged = qrGetAllByAccountAbridgedMock;
    getNowPlayingByQueueIdText = qrGetNowPlayingMock;
    promoteFirstUpcomingToNowPlaying = qrPromoteUpcomingMock;
    getAllUpcomingByQueueIdText = qrGetAllUpcomingMock;
    getHistoryResourcesByQueueIdText = qrGetHistoryPaginatedMock;
    replayPlaybackEvents = qrReplayPlaybackEventsMock;
    addClipToNowPlaying = qrAddClipNowPlayingMock;
    addClipToQueueNext = qrAddClipNextMock;
    addClipToQueueLast = qrAddClipLastMock;
    addClipToQueueBetween = qrAddClipBetweenMock;
    addClipToHistory = qrAddClipHistoryMock;
    removeClipFromQueue = qrRemoveClipMock;
    addItemToNowPlaying = qrAddItemNowPlayingMock;
    addItemToQueueNext = qrAddItemNextMock;
    addItemToQueueLast = qrAddItemLastMock;
    addItemToQueueBetween = qrAddItemBetweenMock;
    addItemToHistory = qrAddItemHistoryMock;
    removeItemFromQueue = qrRemoveItemMock;
    addItemAddByRSSToNowPlaying = qrAddRssNowPlayingMock;
    addItemAddByRSSToQueueNext = qrAddRssNextMock;
    addItemAddByRSSToQueueLast = qrAddRssLastMock;
    addItemAddByRSSToQueueBetween = qrAddRssBetweenMock;
    addItemAddByRSSToHistory = qrAddRssHistoryMock;
    removeItemAddByRSSFromQueue = qrRemoveRssMock;
    addItemSoundbiteToNowPlaying = qrAddSbNowPlayingMock;
    addItemSoundbiteToQueueNext = qrAddSbNextMock;
    addItemSoundbiteToQueueLast = qrAddSbLastMock;
    addItemSoundbiteToQueueBetween = qrAddSbBetweenMock;
    addItemSoundbiteToHistory = qrAddSbHistoryMock;
    removeItemSoundbiteFromQueue = qrRemoveSbMock;
  }

  return {
    ...actual,
    CategoryService: MockCategoryService,
    ChannelVerifiedPublisherService: MockChannelVerifiedPublisherService,
    AccountService: MockAccountService,
    QueueService: MockQueueService,
    QueueResourceService: MockQueueResourceService,
  };
});

const nowPlayingBody = {};
const betweenBody = { position1: 0, position2: 1 };
const nowPlayingBodyWithTimestamp = {
  last_played_at: '2026-09-13T10:00:00.000Z',
  playback_event_kind: 'play',
};

let queueBase: string;

describe('queue routes', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express;

  beforeAll(async () => {
    const result = await startTestApp();
    app = result.app;
    server = result.server;
    ormContext = result.ormContext;
    queueBase = (await getBaseApiUrl()) + '/queue';
  }, 30000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  /**
   * Clears mockResolvedValueOnce chains. Vitest mockReset() removes implementations, so re-apply
   * defaults here (the hoisted vi.fn factories are not restored automatically).
   */
  beforeEach(() => {
    getAccountMock.mockReset();
    getAccountMock.mockImplementation(async () => buildDefaultAccountForQueueTests());
    queueGetByIdTextMock.mockReset();
    queueGetByIdTextMock.mockImplementation(async (_id: string) =>
      defaultQueueGetByIdTextResponse()
    );
  });

  const auth = () => authHeaders(TEST_USER_ID);

  describe('read endpoints', () => {
    it('GET /all-for-account/private returns 200', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      const res = await request(app).get(`${queueBase}/all-for-account/private`).set(auth());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /all-for-account/private returns 401 without auth', async () => {
      const res = await request(app).get(`${queueBase}/all-for-account/private`);
      expect(res.status).toBe(401);
    });

    it('GET /resources/all-by-account-abridged returns 200', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      const res = await request(app)
        .get(`${queueBase}/resources/all-by-account-abridged`)
        .set(auth());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /resources/all-by-account-abridged returns 401 without auth', async () => {
      const res = await request(app).get(`${queueBase}/resources/all-by-account-abridged`);
      expect(res.status).toBe(401);
    });

    describe('per-queue read (ownership)', () => {
      beforeEach(() => {
        queueGetByIdTextMock.mockReset();
        queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
        qrGetHistoryPaginatedMock.mockResolvedValue([[], 0]);
      });

      it('GET /:id/resources/now-playing returns 200', async () => {
        getAccountMock.mockResolvedValueOnce({
          id: TEST_USER_ID,
          id_text: TEST_USER_ACCOUNT_ID_TEXT,
          account_credentials: { email: TEST_EMAIL },
          account_membership_status: {
            membership_expires_at: new Date(Date.now() + 86400000 * 365),
          },
        });
        const res = await request(app)
          .get(`${queueBase}/${QUEUE_ID_TEXT}/resources/now-playing`)
          .set(auth());
        expect(res.status).toBe(200);
      });

      it('GET /:id/resources/now-playing returns 401 without auth', async () => {
        const res = await request(app).get(`${queueBase}/${QUEUE_ID_TEXT}/resources/now-playing`);
        expect(res.status).toBe(401);
      });

      it('POST /:id/resources/promote-upcoming returns 200', async () => {
        getAccountMock.mockResolvedValueOnce({
          id: TEST_USER_ID,
          id_text: TEST_USER_ACCOUNT_ID_TEXT,
          account_credentials: { email: TEST_EMAIL },
          account_membership_status: {
            membership_expires_at: new Date(Date.now() + 86400000 * 365),
          },
        });
        const res = await request(app)
          .post(`${queueBase}/${QUEUE_ID_TEXT}/resources/promote-upcoming`)
          .set(auth());
        expect(res.status).toBe(200);
        expect(qrPromoteUpcomingMock).toHaveBeenCalledWith(QUEUE_ID_TEXT);
      });

      it('POST /:id/resources/promote-upcoming returns 401 without auth', async () => {
        const res = await request(app).post(
          `${queueBase}/${QUEUE_ID_TEXT}/resources/promote-upcoming`
        );
        expect(res.status).toBe(401);
      });

      it('GET /:id/resources/upcoming-all returns 200', async () => {
        getAccountMock.mockResolvedValueOnce({
          id: TEST_USER_ID,
          id_text: TEST_USER_ACCOUNT_ID_TEXT,
          account_credentials: { email: TEST_EMAIL },
          account_membership_status: {
            membership_expires_at: new Date(Date.now() + 86400000 * 365),
          },
        });
        const res = await request(app)
          .get(`${queueBase}/${QUEUE_ID_TEXT}/resources/upcoming-all`)
          .set(auth());
        expect(res.status).toBe(200);
      });

      it('GET /:id/resources/upcoming-all returns 401 without auth', async () => {
        const res = await request(app).get(`${queueBase}/${QUEUE_ID_TEXT}/resources/upcoming-all`);
        expect(res.status).toBe(401);
      });

      it('GET /:id/resources/history-paginated returns 200 with meta', async () => {
        getAccountMock.mockResolvedValueOnce({
          id: TEST_USER_ID,
          id_text: TEST_USER_ACCOUNT_ID_TEXT,
          account_credentials: { email: TEST_EMAIL },
          account_membership_status: {
            membership_expires_at: new Date(Date.now() + 86400000 * 365),
          },
        });
        qrGetHistoryPaginatedMock.mockResolvedValueOnce([[{ id: 1 }], 1]);
        const res = await request(app)
          .get(`${queueBase}/${QUEUE_ID_TEXT}/resources/history-paginated?page=1`)
          .set(auth());
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('data');
        expect(res.body).toHaveProperty('meta');
      });

      it('GET /:id/resources/history-paginated returns 401 without auth', async () => {
        const requestHistory = () =>
          request(app).get(`${queueBase}/${QUEUE_ID_TEXT}/resources/history-paginated?page=1`);

        let res: request.Response;
        try {
          res = await requestHistory();
        } catch (error) {
          // Rare full-suite transient: retry once if connection resets mid-request.
          if (error instanceof Error && /socket hang up/i.test(error.message)) {
            res = await requestHistory();
          } else {
            throw error;
          }
        }

        expect(res.status).toBe(401);
      });
    });
  });

  describe('POST /:queue_id_text/update-is-active', () => {
    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
    });

    it('returns 200 for owner with valid boolean', async () => {
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/update-is-active`)
        .set(auth())
        .send({ is_active_queue: true });
      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Queue updated successfully');
      expect(queueUpdateIsActiveMock).toHaveBeenCalledWith(TEST_USER_ID, QUEUE_ID_TEXT, true);
    });

    it('returns 403 when not the queue owner', async () => {
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(OTHER_USER_ID));
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/update-is-active`)
        .set(auth())
        .send({ is_active_queue: true });
      expect(res.status).toBe(403);
    });

    it('returns 400 for invalid body (non-boolean)', async () => {
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/update-is-active`)
        .set(auth())
        .send({ is_active_queue: 'not-bool' });
      expect(res.status).toBe(400);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/update-is-active`)
        .send({ is_active_queue: true });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /:queue_id_text/playback-events/replay', () => {
    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
    });

    const replayUrl = () => `${queueBase}/${QUEUE_ID_TEXT}/playback-events/replay`;

    it('returns 200 and forwards normalized replay payload', async () => {
      const res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [
            {
              item_id_text: ITEM_ID_TEXT,
              playback_event_kind: 'play',
              playback_position: 12.5,
              media_file_duration: 300,
              last_played_at: '2026-09-13T10:00:00.000Z',
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(qrReplayPlaybackEventsMock).toHaveBeenCalledWith(
        QUEUE_ID_TEXT,
        [
          {
            item_id_text: ITEM_ID_TEXT,
            last_played_at: '2026-09-13T10:00:00.000Z',
            media_file_duration: '300',
            playback_event_kind: 'play',
            playback_position: '12.5',
          },
        ],
        true
      );
    });

    it('returns 400 for empty events, oversized events, and mixed resource refs', async () => {
      let res = await request(app).post(replayUrl()).set(auth()).send({ events: [] });
      expect(res.status).toBe(400);

      res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: Array.from({ length: PLAYBACK_REPLAY_BATCH_LIMIT + 1 }, () => ({
            item_id_text: ITEM_ID_TEXT,
            playback_event_kind: 'play',
          })),
        });
      expect(res.status).toBe(400);

      res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [
            {
              item_id_text: ITEM_ID_TEXT,
              clip_id_text: CLIP_ID_TEXT,
              playback_event_kind: 'play',
            },
          ],
        });
      expect(res.status).toBe(400);

      res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [
            {
              add_by_rss_hash_id: 'abc123',
              item_id_text: ITEM_ID_TEXT,
              playback_event_kind: 'play',
            },
          ],
        });
      expect(res.status).toBe(400);

      res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [{ playback_event_kind: 'play' }],
        });
      expect(res.status).toBe(400);
    });

    it('accepts an Add by RSS hash together with resource data', async () => {
      const resourceData = { title: 'Add by RSS Episode' };
      const res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [
            {
              add_by_rss_hash_id: 'abc123',
              add_by_rss_resource_data: resourceData,
              playback_event_kind: 'play',
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(qrReplayPlaybackEventsMock).toHaveBeenCalledWith(
        QUEUE_ID_TEXT,
        [
          expect.objectContaining({
            add_by_rss_hash_id: 'abc123',
            add_by_rss_resource_data: resourceData,
            playback_event_kind: 'play',
          }),
        ],
        true
      );
    });

    it('returns 401 without auth and 403 for non-owner', async () => {
      let res = await request(app)
        .post(replayUrl())
        .send({
          events: [{ item_id_text: ITEM_ID_TEXT, playback_event_kind: 'play' }],
        });
      expect(res.status).toBe(401);

      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValueOnce(queueOwnedBy(OTHER_USER_ID));
      res = await request(app)
        .post(replayUrl())
        .set(auth())
        .send({
          events: [{ item_id_text: ITEM_ID_TEXT, playback_event_kind: 'play' }],
        });
      expect(res.status).toBe(403);
    });
  });

  describe('clip operations', () => {
    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
    });

    const url = (suffix: string) => `${queueBase}/${QUEUE_ID_TEXT}/clip/${CLIP_ID_TEXT}${suffix}`;

    it('POST now-playing, next, last, between, history and DELETE return expected statuses', async () => {
      let res = await request(app).post(url('/now-playing')).set(auth()).send(nowPlayingBody);
      expect(res.status).toBe(201);
      res = await request(app).post(url('/next')).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(url('/last')).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(url('/between')).set(auth()).send(betweenBody);
      expect(res.status).toBe(201);
      res = await request(app).post(url('/history')).set(auth()).send(nowPlayingBody);
      expect(res.status).toBe(201);
      res = await request(app).delete(url('')).set(auth());
      expect(res.status).toBe(204);
    });

    it('returns 403 when not the owner', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValueOnce(queueOwnedBy(OTHER_USER_ID));
      const res = await request(app).post(url('/next')).set(auth());
      expect(res.status).toBe(403);
    });

    it('returns 401 without auth (next)', async () => {
      const res = await request(app).post(url('/next'));
      expect(res.status).toBe(401);
    });
  });

  describe('item operations', () => {
    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
    });

    const url = (suffix: string) => `${queueBase}/${QUEUE_ID_TEXT}/item/${ITEM_ID_TEXT}${suffix}`;

    it('POST now-playing, next, last, between, history and DELETE return expected statuses', async () => {
      let res = await request(app)
        .post(url('/now-playing'))
        .set(auth())
        .send(nowPlayingBodyWithTimestamp);
      expect(res.status).toBe(201);
      res = await request(app).post(url('/next')).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(url('/last')).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(url('/between')).set(auth()).send(betweenBody);
      expect(res.status).toBe(201);
      res = await request(app).post(url('/history')).set(auth()).send(nowPlayingBody);
      expect(res.status).toBe(201);
      res = await request(app).delete(url('')).set(auth());
      expect(res.status).toBe(204);
    });

    it('returns 403 when not the owner (next)', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValueOnce(queueOwnedBy(OTHER_USER_ID));
      const res = await request(app).post(url('/next')).set(auth());
      expect(res.status).toBe(403);
    });

    it('returns 401 without auth (next)', async () => {
      const res = await request(app).post(url('/next'));
      expect(res.status).toBe(401);
    });

    it('lets a member insert through now-playing', async () => {
      qrAddItemNowPlayingMock.mockClear();
      const res = await request(app)
        .post(url('/now-playing'))
        .set(auth())
        .send(nowPlayingBodyWithTimestamp);
      expect(res.status).toBe(201);
      expect(qrAddItemNowPlayingMock).toHaveBeenCalledWith(
        QUEUE_ID_TEXT,
        ITEM_ID_TEXT,
        expect.anything(),
        true
      );
    });

    it('accepts valid ISO timestamp on now-playing and rejects malformed values', async () => {
      let res = await request(app).post(url('/now-playing')).set(auth()).send({
        last_played_at: '2026-09-13T10:00:00.000Z',
        playback_event_kind: 'play',
      });
      expect(res.status).toBe(201);

      res = await request(app).post(url('/now-playing')).set(auth()).send({
        last_played_at: 'not-an-iso-date',
        playback_event_kind: 'play',
      });
      expect(res.status).toBe(400);
    });

    it('passes deletion tombstones so older removals are treated as no-ops server-side', async () => {
      const tombstone = '2026-09-13T09:55:00.000Z';
      const res = await request(app)
        .delete(url(''))
        .set(auth())
        .send({ last_played_at: tombstone });
      expect(res.status).toBe(204);
      expect(qrRemoveItemMock).toHaveBeenCalledWith(QUEUE_ID_TEXT, ITEM_ID_TEXT, {
        last_played_at: tombstone,
      });
    });
  });

  describe('item-add-by-rss operations', () => {
    const rssData = { add_by_rss_resource_data: { feed_url: 'https://ex.com/f' } };

    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
    });

    it('POST now-playing and other positions return 201; DELETE remove returns 204', async () => {
      let res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/now-playing`)
        .set(auth())
        .send({
          add_by_rss_resource_data: { a: 1 },
          playback_position: 0,
        });
      expect(res.status).toBe(201);

      res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/next`)
        .set(auth())
        .send(rssData);
      expect(res.status).toBe(201);
      res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/last`)
        .set(auth())
        .send(rssData);
      expect(res.status).toBe(201);
      res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/between`)
        .set(auth())
        .send({ ...rssData, ...betweenBody });
      expect(res.status).toBe(201);
      res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/history`)
        .set(auth())
        .send({
          add_by_rss_resource_data: { a: 1 },
        });
      expect(res.status).toBe(201);

      res = await request(app)
        .delete(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/${ADD_RSS_HASH}`)
        .set(auth());
      expect(res.status).toBe(204);
    });

    it('returns 403 when not the owner (next)', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValueOnce(queueOwnedBy(OTHER_USER_ID));
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/next`)
        .set(auth())
        .send(rssData);
      expect(res.status).toBe(403);
    });

    it('returns 401 without auth (next)', async () => {
      const res = await request(app)
        .post(`${queueBase}/${QUEUE_ID_TEXT}/item-add-by-rss/next`)
        .send(rssData);
      expect(res.status).toBe(401);
    });
  });

  describe('item-soundbite operations', () => {
    beforeEach(() => {
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValue(queueOwnedBy(TEST_USER_ID));
    });

    const base = () => `${queueBase}/${QUEUE_ID_TEXT}/item-soundbite/${SOUNDBITE_ID_TEXT}`;

    it('POST now-playing, next, last, between, history and DELETE return expected statuses', async () => {
      let res = await request(app).post(`${base()}/now-playing`).set(auth()).send(nowPlayingBody);
      expect(res.status).toBe(201);
      res = await request(app).post(`${base()}/next`).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(`${base()}/last`).set(auth());
      expect(res.status).toBe(201);
      res = await request(app).post(`${base()}/between`).set(auth()).send(betweenBody);
      expect(res.status).toBe(201);
      res = await request(app).post(`${base()}/history`).set(auth()).send(nowPlayingBody);
      expect(res.status).toBe(201);
      res = await request(app).delete(base()).set(auth());
      expect(res.status).toBe(204);
    });

    it('returns 403 when not the owner (next)', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      queueGetByIdTextMock.mockReset();
      queueGetByIdTextMock.mockResolvedValueOnce(queueOwnedBy(OTHER_USER_ID));
      const res = await request(app).post(`${base()}/next`).set(auth());
      expect(res.status).toBe(403);
    });

    it('returns 401 without auth (next)', async () => {
      const res = await request(app).post(`${base()}/next`);
      expect(res.status).toBe(401);
    });
  });

  describe('expired membership', () => {
    const clip = `/clip/${CLIP_ID_TEXT}`;
    const item = `/item/${ITEM_ID_TEXT}`;
    const rss = '/item-add-by-rss';
    const soundbite = `/item-soundbite/${SOUNDBITE_ID_TEXT}`;
    const rssBody = { add_by_rss_resource_data: { feed_url: 'https://ex.com/f' } };
    const rssPlaybackBody = { add_by_rss_resource_data: { a: 1 } };
    const replayBody = {
      events: [{ item_id_text: ITEM_ID_TEXT, playback_event_kind: 'play' }],
    };

    const routeMocks = [
      qrAddClipNextMock,
      qrAddClipLastMock,
      qrAddClipBetweenMock,
      qrAddClipHistoryMock,
      qrAddClipNowPlayingMock,
      qrRemoveClipMock,
      qrAddItemNextMock,
      qrAddItemLastMock,
      qrAddItemBetweenMock,
      qrAddItemHistoryMock,
      qrAddItemNowPlayingMock,
      qrRemoveItemMock,
      qrAddRssNextMock,
      qrAddRssLastMock,
      qrAddRssBetweenMock,
      qrAddRssHistoryMock,
      qrAddRssNowPlayingMock,
      qrRemoveRssMock,
      qrAddSbNextMock,
      qrAddSbLastMock,
      qrAddSbBetweenMock,
      qrAddSbHistoryMock,
      qrAddSbNowPlayingMock,
      qrRemoveSbMock,
      qrPromoteUpcomingMock,
      qrReplayPlaybackEventsMock,
      queueUpdateIsActiveMock,
    ];

    const queueUrl = (suffix: string) => `${queueBase}/${QUEUE_ID_TEXT}${suffix}`;

    beforeEach(() => {
      getAccountMock.mockImplementation(async () => buildExpiredAccountForQueueTests());
      for (const mock of routeMocks) {
        mock.mockClear();
      }
    });

    it.each([
      { name: 'clip next', suffix: `${clip}/next`, body: undefined, mock: qrAddClipNextMock },
      { name: 'clip last', suffix: `${clip}/last`, body: undefined, mock: qrAddClipLastMock },
      {
        name: 'clip between',
        suffix: `${clip}/between`,
        body: betweenBody,
        mock: qrAddClipBetweenMock,
      },
      {
        name: 'clip history',
        suffix: `${clip}/history`,
        body: nowPlayingBody,
        mock: qrAddClipHistoryMock,
      },
      { name: 'item next', suffix: `${item}/next`, body: undefined, mock: qrAddItemNextMock },
      { name: 'item last', suffix: `${item}/last`, body: undefined, mock: qrAddItemLastMock },
      {
        name: 'item between',
        suffix: `${item}/between`,
        body: betweenBody,
        mock: qrAddItemBetweenMock,
      },
      {
        name: 'item history',
        suffix: `${item}/history`,
        body: nowPlayingBody,
        mock: qrAddItemHistoryMock,
      },
      { name: 'Add by RSS next', suffix: `${rss}/next`, body: rssBody, mock: qrAddRssNextMock },
      { name: 'Add by RSS last', suffix: `${rss}/last`, body: rssBody, mock: qrAddRssLastMock },
      {
        name: 'Add by RSS between',
        suffix: `${rss}/between`,
        body: { ...rssBody, ...betweenBody },
        mock: qrAddRssBetweenMock,
      },
      {
        name: 'Add by RSS history',
        suffix: `${rss}/history`,
        body: rssPlaybackBody,
        mock: qrAddRssHistoryMock,
      },
      {
        name: 'soundbite next',
        suffix: `${soundbite}/next`,
        body: undefined,
        mock: qrAddSbNextMock,
      },
      {
        name: 'soundbite last',
        suffix: `${soundbite}/last`,
        body: undefined,
        mock: qrAddSbLastMock,
      },
      {
        name: 'soundbite between',
        suffix: `${soundbite}/between`,
        body: betweenBody,
        mock: qrAddSbBetweenMock,
      },
      {
        name: 'soundbite history',
        suffix: `${soundbite}/history`,
        body: nowPlayingBody,
        mock: qrAddSbHistoryMock,
      },
    ])('refuses add route $name with membership_expired', async ({ suffix, body, mock }) => {
      const res = await request(app).post(queueUrl(suffix)).set(auth()).send(body);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('membership_expired');
      expect(mock).not.toHaveBeenCalled();
    });

    it.each([
      { name: 'clip', suffix: clip, mock: qrRemoveClipMock },
      { name: 'item', suffix: item, mock: qrRemoveItemMock },
      { name: 'Add by RSS', suffix: `${rss}/${ADD_RSS_HASH}`, mock: qrRemoveRssMock },
      { name: 'soundbite', suffix: soundbite, mock: qrRemoveSbMock },
    ])('removes a $name row', async ({ suffix, mock }) => {
      const res = await request(app).delete(queueUrl(suffix)).set(auth());
      expect(res.status).toBe(204);
      expect(mock).toHaveBeenCalled();
    });

    it('promotes the first upcoming row', async () => {
      const res = await request(app).post(queueUrl('/resources/promote-upcoming')).set(auth());
      expect(res.status).toBe(200);
      expect(qrPromoteUpcomingMock).toHaveBeenCalledWith(QUEUE_ID_TEXT);
    });

    it.each([
      { name: 'private queues', path: () => `${queueBase}/all-for-account/private` },
      {
        name: 'abridged resources',
        path: () => `${queueBase}/resources/all-by-account-abridged`,
      },
      { name: 'now playing', path: () => queueUrl('/resources/now-playing') },
      { name: 'upcoming', path: () => queueUrl('/resources/upcoming-all') },
      { name: 'history', path: () => queueUrl('/resources/history-paginated?page=1') },
    ])('reads $name', async ({ path }) => {
      const res = await request(app).get(path()).set(auth());
      expect(res.status).toBe(200);
    });

    it('switches the active queue', async () => {
      const res = await request(app)
        .post(queueUrl('/update-is-active'))
        .set(auth())
        .send({ is_active_queue: true });
      expect(res.status).toBe(200);
      expect(queueUpdateIsActiveMock).toHaveBeenCalledWith(TEST_USER_ID, QUEUE_ID_TEXT, true);
    });

    const nowPlayingRoutes = [
      {
        name: 'clip',
        suffix: `${clip}/now-playing`,
        body: nowPlayingBody,
        resourceArg: CLIP_ID_TEXT,
        mock: qrAddClipNowPlayingMock,
      },
      {
        name: 'item',
        suffix: `${item}/now-playing`,
        body: nowPlayingBodyWithTimestamp,
        resourceArg: ITEM_ID_TEXT,
        mock: qrAddItemNowPlayingMock,
      },
      {
        name: 'Add by RSS',
        suffix: `${rss}/now-playing`,
        body: { ...rssPlaybackBody, playback_position: 0 },
        resourceArg: expect.anything(),
        mock: qrAddRssNowPlayingMock,
      },
      {
        name: 'soundbite',
        suffix: `${soundbite}/now-playing`,
        body: nowPlayingBody,
        resourceArg: SOUNDBITE_ID_TEXT,
        mock: qrAddSbNowPlayingMock,
      },
    ];

    it.each(nowPlayingRoutes)(
      'plays a stored $name row without allowCreate',
      async ({ suffix, body, resourceArg, mock }) => {
        const res = await request(app).post(queueUrl(suffix)).set(auth()).send(body);
        expect(res.status).toBe(201);
        expect(mock).toHaveBeenCalledWith(QUEUE_ID_TEXT, resourceArg, expect.anything(), false);
      }
    );

    it.each(nowPlayingRoutes)(
      'answers membership_expired when $name now-playing would insert',
      async ({ suffix, body, mock }) => {
        mock.mockRejectedValueOnce(new QueuePlaybackCreateRequiresMembershipError());
        const res = await request(app).post(queueUrl(suffix)).set(auth()).send(body);
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('membership_expired');
        expect(res.body.i18nKey).toBe('membership.membership_expired');
      }
    );

    it('replays playback events without allowCreate', async () => {
      const res = await request(app)
        .post(queueUrl('/playback-events/replay'))
        .set(auth())
        .send(replayBody);
      expect(res.status).toBe(200);
      expect(qrReplayPlaybackEventsMock).toHaveBeenCalledWith(
        QUEUE_ID_TEXT,
        expect.any(Array),
        false
      );
    });

    it('answers membership_expired when a replay would insert', async () => {
      qrReplayPlaybackEventsMock.mockRejectedValueOnce(
        new QueuePlaybackCreateRequiresMembershipError()
      );
      const res = await request(app)
        .post(queueUrl('/playback-events/replay'))
        .set(auth())
        .send(replayBody);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('membership_expired');
    });
  });
});
